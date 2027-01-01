import db from '../config/MySQL.js';
//import { updateDocument } from '../controller/DocumentController.js';

const Document = {
    async createDocument({userId, title, topic = null, fileName, filePath, fileSize, status, language = 'en'}) {
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            const [documentResult] = await connection.execute(
                `INSERT INTO documents (user_id, title, topic, file_name, file_path, file_size, status, language)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [userId, title, topic, fileName, filePath, fileSize, status, language]
            );

            const documentId = documentResult.insertId;

            //Insert chunk
            // if (chunks && chunks.length > 0) {
            //     for (const chunk of chunks) {
            //         await connection.execute(
            //             `INSERT INTO document_chunks (document_id, content, page_number, chunk_index)
            //             VALUES (?, ?, ?, ?)`,
            //             [documentId, chunk.content, chunk.pageNumber || 0, chunk.chunkIndex]
            //         )
            //     }
            // }
            await connection.commit();
            return documentId;

        } catch (error) {
            //Rool back if anything fails
            await connection.rollback();
            console.error("Error when creating document: " + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    async getAllTopics(userId) {
        const connection = await db.getConnection();

        try {
            const [rows] = await connection.execute(
                `
                SELECT DISTINCT topic
                FROM documents
                WHERE user_id = ? AND topic IS NOT NULL AND topic != ''
                ORDER BY topic ASC
                `, [userId]
            );

            return rows.map(r => r.topic);

        } catch (error) {
            console.error("Error when getting all documents topics due to: " + error);
            throw error;
        } finally {
            connection.release();
        }
    },

    //Optional filters: search (title or file name), startDate / endDate (the day it was uploaded, inclusive).
    async getAllDocuments(userId, { search, startDate, endDate } = {}) {
        const connection = await db.getConnection();

        try {
            let where = `WHERE d.user_id = ?`;
            const params = [userId];

            if (search && search.trim()) {
                const term = `%${search.trim()}%`;
                where += ` AND (d.title LIKE ? OR d.file_name LIKE ?)`;
                params.push(term, term);
            }
            if (startDate) { where += ` AND DATE(d.upload_date) >= ?`; params.push(startDate); }
            if (endDate) { where += ` AND DATE(d.upload_date) <= ?`; params.push(endDate); }

            const [rows] = await connection.execute(
                `SELECT
                    d.*,
                    COUNT(DISTINCT f.id) AS flashcardCount,
                    COUNT(DISTINCT q.id) AS quizCount
                 FROM documents d
                 LEFT JOIN flashcards f ON f.document_id = d.id
                 LEFT JOIN quizzes q ON q.document_id = d.id
                 ${where}
                 GROUP BY d.id
                 ORDER BY d.last_accessed DESC
                `, params
            );

            return rows

        } catch (error) {
            console.error("Error when getting all documents due to: " + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    async updateDocument(documentId, {extractedText, chunks, status}) {
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();
            
            //1.) Update maun dicument
            await connection.execute(
                `UPDATE documents
                 SET extracted_text = ?, status = ? WHERE id = ?`,
                 [extractedText, status, documentId]
            );

            //Delete old chunks (if reprocessing)
            await connection.execute(
                `DELETE FROM document_chunks WHERE document_id = ?`,
                [documentId]
            );

            //Insert new chunks
            if (chunks && chunks.length > 0) {
                for (const chunk of chunks) {
                    await connection.execute(
                        `INSERT INTO document_chunks
                         (document_id, content, chunk_index, page_number)
                         VALUES (?, ?, ?, ?)`,
                         [documentId, chunk.content, chunk.chunkIndex, chunk.pageNumber || 0]
                    );
                }
            }

            await connection.commit();

        } catch (error) {
            await connection.rollback();
            console.error(`Fail to update document with id: ${documentId} due to: ` + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    async getParticularDocument(documentId) {
        const connection = await db.getConnection();

        try {
            //Only needed when during insert, update and delete
            //await connection.beginTransaction();
            const [result] = await connection.execute(
                `SELECT * FROM documents WHERE id = ?`, [documentId]
            );

            return result[0];

        } catch (error) {
            console.error(`Fail to get the particular document with id ${documentId} due to: ` + error);

        } finally {
            connection.release();
        }
    },

    async deleteDocument(documentId, userId) {
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            // 1. Delete document chunks
            await connection.execute(`DELETE FROM document_chunks WHERE document_id = ?`, [documentId]);

            // 2. Delete chat messages and relevant_chunks (chat_id FK)
            const [chatRows] = await connection.execute(`SELECT id FROM chat_histories WHERE document_id = ?`, [documentId]);
            for (const ch of chatRows) {
                await connection.execute(`DELETE FROM relevant_chunks WHERE chat_id = ?`, [ch.id]).catch(() => {});
                await connection.execute(`DELETE FROM messages WHERE chat_id = ?`, [ch.id]).catch(() => {});
            }
            await connection.execute(`DELETE FROM chat_histories WHERE document_id = ?`, [documentId]);

            // 3. Delete quiz options, user_answers, questions, then quizzes
            const [quizRows] = await connection.execute(`SELECT id FROM quizzes WHERE document_id = ?`, [documentId]);
            for (const q of quizRows) {
                const [questionRows] = await connection.execute(`SELECT id FROM questions WHERE quiz_id = ?`, [q.id]);
                for (const qn of questionRows) {
                    await connection.execute(`DELETE FROM options WHERE question_id = ?`, [qn.id]).catch(() => {});
                    await connection.execute(`DELETE FROM user_answers WHERE question_id = ?`, [qn.id]).catch(() => {});
                }
                await connection.execute(`DELETE FROM user_answers WHERE quiz_id = ?`, [q.id]).catch(() => {});
                await connection.execute(`DELETE FROM questions WHERE quiz_id = ?`, [q.id]);
            }
            await connection.execute(`DELETE FROM quizzes WHERE document_id = ?`, [documentId]);

            // 4. Delete flashcard items then flashcards
            const [flashcardRows] = await connection.execute(`SELECT id FROM flashcards WHERE document_id = ?`, [documentId]);
            for (const fc of flashcardRows) {
                await connection.execute(`DELETE FROM flashcard_items WHERE flashcard_id = ?`, [fc.id]);
            }
            await connection.execute(`DELETE FROM flashcards WHERE document_id = ?`, [documentId]);

            //Delete the fill-in-the-blank sets
            await connection.execute(`DELETE FROM fill_blank_sets WHERE document_id = ?`, [documentId]);

            // 5. Finally delete the document
            await connection.execute(
                `DELETE FROM documents WHERE id = ? AND user_id = ?`,
                [documentId, userId]
            );

            await connection.commit();

        } catch (error) {
            await connection.rollback();
            console.error(`Fail to delete document with id: ${documentId} due to: ` + error);
            throw error;

        } finally {
            connection.release();
        }

    },

    async getDocumentChunks(documentId) {
        const connection = await db.getConnection();

        try {
            const [rows] = await connection.execute(
                `SELECT id, document_id, content, chunk_index, page_number
                 FROM document_chunks
                 WHERE document_id = ?
                 ORDER BY chunk_index ASC
                `, [documentId]);

            return rows    

        } catch (error) {
            console.error(`Fail to get chunks for document id ${documentId} due to: ` + error);
            throw error;

        } finally {
            connection.release();
        }
    }
}

export default Document;