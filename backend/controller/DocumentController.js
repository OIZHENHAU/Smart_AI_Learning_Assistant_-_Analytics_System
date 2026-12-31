import Document from "../models/Document.js";
import Flashcard from "../models/Flashcard.js";
import Achievement from "../models/Achievement.js";
import Quiz from "../models/Quiz.js";
import { extractTextFromPDFFile } from '../utils/PdfParse.js';
import { extractTextFromWord } from '../utils/WordParser.js';
import { extractTextFromPPT } from '../utils/PptParser.js';
import { chunkText } from "../utils/TextChunker.js";
import { translateText } from "../utils/GeminiService.js";
import fs from 'fs/promises';

//Upload pdf document: POST /api/document/upload
export const uploadDocument = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: "Please upload a file.",
                statusCode: 400
            });
        }

        const fileType = getFileType(req.file);

        if (fileType === "unsupported") {
            await fs.unlink(req.file.path);

            return res.status(400).json({
                success: false,
                error: "Unsupported file type. Only PDF, DOCX, PPTX allowed.",
                statusCode: 400
            });
        }

        const { title, language = 'en', topic} = req.body;

        if (!title) {
            //Delete uplaod file if no title was provided
            await fs.unlink(req.file.path);

            return res.status(400).json({
                success: false,
                error: "Please provide a document title.",
                statusCode: 400
            });
        }

        const currentTopic = topic?.trim().slice(0, 100);

        if (!currentTopic) {
            //Remove the uplaoad file if the topic was not provide by the user
            await fs.unlink(req.file.path);

            return res.status(400).json({
                success: false,
                error: "Please provide topic for this document.",
                statusCode: 400
            });
        }

        //VCpnstruct the URL for the uploaded file
        const fileName = req.file.filename;
        //const baseURL = `http://localhost:${process.env.PORT || 5528}`;
        const baseURL = '';
        const fileURL = `${baseURL}/uploads/documents/${fileName}`;

        const currentDocumentId = await Document.createDocument({
            userId: req.user.id,
            title,
            topic: currentTopic,
            fileName: fileName,
            filePath: fileURL,
            fileSize: req.file.size,
            status: 'processing',
            language
        });

        //Update the daily goal progress for the user after uploading a document.
        await Achievement.updateDailyGoalProgress({ userId: req.user.id, eventType: 'upload', amount: 1 });

        processDocument(currentDocumentId, req.file.path, fileType, language).catch(err => {
            console.error('Fail to processing the file due to: ' + err);

        });

        const currentDocument = await Document.getParticularDocument(currentDocumentId);

        if (!currentDocument) {
            return res.status(404).json({
                success: false,
                error: "Document not found.",
                statusCode: 404
            });
        }

        res.status(201).json({
            success: true,
            data: {
                userId: currentDocument.user_id,
                title: currentDocument.title,
                fileName: currentDocument.file_name,
                filePath: currentDocument.file_path,
                fileSize: currentDocument.file_size,
                status: currentDocument.status,
                uploadDate: currentDocument.upload_date,
                lastAccess: currentDocument.last_accessed
            },

            message: "The document was uploaded swuccessfully! Processing the request....",
            statusCode: 201
        })

    } catch (error) {
        //Clean up file on error
        if (req.file) {
            const filePath = req.file.path;
            await fs.unlink(filePath).catch(() => {});
        }
        next(error);
    }
};

//Get all documents GET /api/documents
export const getAllDocuments = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { search, startDate, endDate } = req.query; //the search bar's filters, all optional
        const allDocuments = await Document.getAllDocuments(userId, { search, startDate, endDate });

        res.status(200).json({
            success: true,
            count: allDocuments.length,
            data: allDocuments,
            statusCode: 200
        });
        
    } catch (error) {
        console.error("Fail to retrieve all document due to: " + error);
        next(error);
    }
};

//GET get all the topic from the uploaded documents GET /api/documents/topics
export const getDocumentTopics = async (req, res, next) => {
    try {
        const topics = await Document.getAllTopics(req.user.id);

        res.status(200).json({
            success: true,
            data: topics,
            statusCode: 200
        });

    } catch (error) {
        console.error('Fail to retrieve the document topics due to: ' + error);
        next(error);
    }
};

//Get a particular document GET /api/document/:id
export const getDocument = async (req, res, next) => {
    try {
        const documentId = req.params.id;
        const userId = req.user.id;

        const document = await Document.getParticularDocument(documentId);

        if (!document || document.user_id !== userId) {
            return res.status(404).json({
                success: false,
                error: "Document not found when get a particular document.",
                statusCode: 404
            });
        }

        const flashcardCount = await Flashcard.countDocumentFlashcard(documentId, userId);
        const quizCount = await Quiz.countDocumentQuiz(documentId, userId);

        res.status(200).json({
            success: true,
            data: {
                ...document,
                flashcardCount: flashcardCount,
                quizCount: quizCount
            }
        });

    } catch (error) {
        console.error("Fail to retrieve the document due to: " + error);
        next(error);
    }
}


//Delete a particulat document DELETE /api/document/:id
export const deleteDocument = async (req, res, next) => {
    try {
        const documentId = req.params.id;
        const userId = req.user.id;

        const currentDocument = await Document.getParticularDocument(documentId);

        if (!currentDocument || currentDocument.user_id !== userId) {
            return res.status(404).json({
                success: false,
                error: "Document not found when try to delete."
            });
        }

        //Delete the file from the file system
        await fs.unlink(currentDocument.file_path).catch(() => {});

        await Document.deleteDocument(documentId, userId);

        res.status(200).json({
            success: true,
            message: "Document deleted successfully.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to delete the document due to: " + error);
        next(error);
    }
}

//Functon to process PDF, Word, PowerPoint file
async function processDocument(documentId, filePath, fileType, language = 'en') {
    try {
        let text = "";

        if (fileType === "pdf") {
            const { text: pdfText } = await extractTextFromPDFFile(filePath);
            text = pdfText;

        } else if (fileType === "docx") {
            text = await extractTextFromWord(filePath);

        } else if (fileType === "pptx") {
            text = await extractTextFromPPT(filePath);

        }

        // Safety check
        if (!text || text.trim().length === 0) {
            console.warn(`Empty text extracted for document ${documentId}`);
            throw new Error("No text extracted from file");
        }

        // Translate extracted text if language is not English
        if (language !== 'en') {
            console.log(`Translating document ${documentId} to language: ${language}`);
            text = await translateText(text, language);
        }

        //Create chunks
        const chunks = chunkText(text, 500, 50);

        await Document.updateDocument(documentId, {
            extractedText: text,
            chunks: chunks,
            status: 'ready'
        });

        const successMessage = `Document with id: ${documentId} process successfully!`;
        console.log(successMessage);

    } catch (error) {
        console.error(`Fail to process the document with id: ${documentId} due to: ` + error);

        await Document.updateDocument(documentId, {
            extractedText: null,
            chunks: [],
            status: "failed"
        });

    }
}

//Upload file based on pdf, word, or powerpoint
const getFileType = (file) => {
    const mime = file.mimetype;
    const ext = file.originalname.split('.').pop().toLowerCase();

    // PDF
    if (mime === "application/pdf" || ext === "pdf") {
        return "pdf";
    }

    // Word
    if (
        mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        ext === "docx"
    ) {
        return "docx";
    }

    // PowerPoint
    if (
        mime === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
        ext === "pptx"
    ) {
        return "pptx";
    }

    return "unsupported";
};