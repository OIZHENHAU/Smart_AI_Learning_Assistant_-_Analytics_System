import { generateText, generateTextWithGemini } from './LLMClient.js';
import { identifyTopics } from './TopicService.js';

const LANGUAGE_NAMES = {
    en: 'English',
    ms: 'Bahasa Melayu',
    zh: 'Chinese (Simplified)',
    ta: 'Tamil',
    ar: 'Arabic'
};

function pickShortParagraphFromDocument(text, count, randomStart = false) {
    text = text.replace(/-- \d+ of \d+ --/g, ' ').replace(/\s+/g, ' ').trim();

    if (text.length <= count * 700) {
        return text;
    }

    const paragraphLength = Math.floor(text.length / count);
    const eachPartOfDocument = [];

    for (let i = 0; i < count; i++) {
        let startLength = i * paragraphLength;

        //For a retry, read a different part of each section
        if (randomStart) {
            startLength += Math.floor(Math.random() * (paragraphLength - 700));
        }

        //Take 700 characters from this section
        eachPartOfDocument.push(text.substring(startLength, startLength + 700));
    }

    return eachPartOfDocument.join('\n\n');
}

/**
 * Translate text to a target language
 * @param {string} text - Text to translate
 * @param {string} language - Target language code
 * @returns {Promise<string>}
 */
export const translateText = async (text, language) => {
    const langName = LANGUAGE_NAMES[language] || language;
    const chunkSize = 12000;
    const chunks = [];

    for (let i = 0; i < text.length; i += chunkSize) {
        chunks.push(text.substring(i, i + chunkSize));
    }

    const translatedChunks = [];
    for (const chunk of chunks) {
        const prompt = `Translate the following text to ${langName}. Return only the translated text with no extra commentary.

Text:
${chunk}`;
        const result = await generateText(prompt);
        translatedChunks.push(result);
    }

    return translatedChunks.join('\n');
};

//Check if the answer only repeats the words of the question
function isAnswerCopiedFromQuestion(question, answer) {
    const getWords = (text) => text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];

    const questionWords = getWords(question);
    const answerWords = getWords(answer).filter(word => !/^\d+$/.test(word));
    const sameWords = answerWords.filter(word => questionWords.includes(word));

    //Short answers are allowed.
    return answerWords.length >= 4 && sameWords.length / answerWords.length >= 0.8;
}

/**
 * Generate flashcards from text
 * @param {string} text - Document text
 * @param {number} count - Number of flashcards to generate
 * @param {string} language - Language code for output
 * @returns {Promise<Array<{question: string, answer: string, difficulty: string}>>}
 */
export const generateFlashcards = async (text, count = 10, language = 'en') => {
    let inputText = '';
    let langInstruction = '';

    if (process.env.AI_PROVIDER === 'qwen') {
        inputText = pickShortParagraphFromDocument(text, count);

    } else {
        inputText = text.substring(0, 15000);

    }

    if (language !== 'en') {
        langInstruction = `All questions and answers MUST be written in ${LANGUAGE_NAMES[language] || language}.`;
    }

    //Ask for 3 extra cards because weak cards are removed below
    const promptQuestion = `Generate exactly ${count + 3} educational flashcards from the following text.
    ${langInstruction}
    Format each flashcards as:
    Q: [Clear, specific questions]
    A: [Concise, accurate answer]
    D: [Difficulty level: easy, medium or hard]

    Seperate each flashcards with "---"

    Rules:
    - Test important concepts, not names, dates or small details.
    - Use a mix of "what", "why" and "how" questions.
    - Write each answer on one line, as 1 to 2 full sentences.
    - Do not repeat the same idea.
    - Ignore learning objectives, tables of contents and lecture outlines.
    - The answer must explain or list the actual information, never repeat the question.
    - Only ask a question if the text contains its full answer.

    Text:
    ${inputText}`;

    try {
        const generateText_result = await generateText(promptQuestion);

        const flashcards = [];
        const cards = generateText_result.split('---').filter(x => x.trim());

        for (const card of cards) {
            const lines = card.trim().split('\n');
            let question = '';
            let answer = '';
            let difficulty = 'medium';

            for (const line of lines) {
                if (line.startsWith('Q:')) {
                    question = line.substring(2).trim();

                } else if (line.startsWith('A:')) {
                    answer = line.substring(2).trim();

                } else if (line.startsWith('D:')) {
                    const diff = line.substring(2).trim().toLowerCase();

                    if (['easy', 'medium', 'hard'].includes(diff)) {
                        difficulty = diff;
                    }
                }
            }

            const isDuplicate = flashcards.some(f => f.question.toLowerCase() === question.toLowerCase());

            if (question && answer && !isDuplicate && !isAnswerCopiedFromQuestion(question, answer)) {
                flashcards.push({ question, answer, difficulty });
            }
        }

        return flashcards.slice(0, count);

    } catch (error) {
        console.error("Fail to generate flashcards by AI due to: " + error);
        throw error;
    }
};

//Check if two options are the same, ignoring capital letters, "a/an/the" and the full stop
function hasDuplicateOptions(options) {
    const cleanOptions = options.map(option =>
        option.toLowerCase().replace(/^(a|an|the)\s+/, '').replace(/[.\s]+$/, '')
    );
    return new Set(cleanOptions).size !== options.length;
}

/**
 * Generate quiz questions
 * @param {string} text - Document text
 * @param {number} numQuestions - Number of questions
 * @param {string} language - Language code for output
 * @param {Array<string>} oldQuestions - Questions that should not be repeated (used when retrying a quiz)
 * @returns {Promise<Array<{question: string, options: Array, correctAnswer: string, explanation: string, difficulty: string}>>}
 */
export const generateQuiz = async (text, numQuestions = 10, language = 'en', oldQuestions = []) => {
    let inputText = '';
    let langInstruction = '';
    let avoidInstruction = '';

    if (process.env.AI_PROVIDER === 'qwen') {
        inputText = pickShortParagraphFromDocument(text, numQuestions, oldQuestions.length > 0);

    } else {
        inputText = text.substring(0, 15000);

        if (oldQuestions.length > 0) {
            avoidInstruction = `Do NOT repeat these questions:\n${oldQuestions.join('\n')}`;
        }
    }

    if (language !== 'en') {
        langInstruction = `All questions and answers MUST be written in ${LANGUAGE_NAMES[language] || language}.`;
    }

    const promptQuestion = `Generate exactly ${numQuestions} multiple choice questions from the following text.
    ${langInstruction}
    ${avoidInstruction}
    Format each queston as:
    Q: [Question]
    Q1: [Option 1]
    Q2: [option 2]
    Q3: [Option 3]
    Q4: [Option 4]
    C: [Correct option - exactly as written above]
    E: [Brief explanation]
    D: [Difficulty: easy, medium, or hard]
    H: [Hint - A helpful tip or clue that points the learner in the right direction. The hint should guide thinking without 
    revealing the answer directly. Example hint: "Think about the order of operations" or "Remember that arrays are zero-indexed"]
    T: [Short topic name this question belongs to, e.g. "React Hooks", "Data Types", "Sorting Algorithms"]

    Seperate questions with "---"
    The 4 options must have different meanings. Only one option can be correct.

    Text:
    ${inputText}`;

    try {
        const generateText_result = await generateText(promptQuestion);

        if (!generateText_result) {
            console.error("AI returned empty response for quiz generation.");
            return [];
        }

        console.log("AI raw response (first 500 chars):", generateText_result.substring(0, 500));

        const questions = [];
        const questionBlocks = generateText_result.split('---').filter(x => x.trim());

        for (const block of questionBlocks) {
            const lines = block.trim().split('\n');
            let question, explanation, correctAnswer, hints = "";
            let options = [];
            let difficulty = "medium";

            let topic = null;
            for (const line of lines) {
                const line_trim = line.trim();

                if (line_trim.startsWith('Q:')) {
                    question = line_trim.substring(2).trim();

                } else if (line_trim.match(/^Q\d:/)) {
                    options.push(line_trim.substring(3).trim());

                } else if (line_trim.startsWith('C:')) {
                    correctAnswer = line_trim.substring(2).trim();

                } else if (line_trim.startsWith('E:')) {
                    explanation = line_trim.substring(2).trim();

                } else if (line_trim.startsWith('D:')) {
                    const diff = line_trim.substring(2).trim().toLowerCase();

                    if (["easy", "medium", "hard"].includes(diff)) {
                        difficulty = diff;
                    }

                } else if (line_trim.startsWith('H:')) {
                    hints = line_trim.substring(2).trim();

                } else if (line_trim.startsWith('T:')) {
                    topic = line_trim.substring(2).trim();

                } else if (line_trim.match(/^\d+\./) || line_trim.match(/^[A-D]\)/)) {
                    const optionText = line_trim.replace(/^\d+\./, '').replace(/^[A-D]\)/, '').trim();
                    options.push(optionText);

                }
            }

            //Skip a broken question that has no correct answer
            if (!correctAnswer) {
                continue;
            }

            // Resolve "Q3" or "Q3: full text" to the actual option text
            if (correctAnswer.match(/^Q(\d+)/)) {
                const idx = parseInt(correctAnswer.match(/^Q(\d+)/)[1]) - 1;
                if (idx >= 0 && idx < options.length) {
                    correctAnswer = options[idx];
                }
            }

            //The AI sometimes gives a correct answer that is not one of the options
            const matchedOption = options.find(o => o.toLowerCase() === correctAnswer.toLowerCase());

            if (!matchedOption) {
                console.warn('Skipped question because the correct answer is not in the options:', question);
                continue;
            }
            
            correctAnswer = matchedOption;

            if (questions.some(q => q.question === question) || oldQuestions.includes(question)) {
                continue;
            }

            if (hasDuplicateOptions(options)) {
                console.warn('Skipped question because some options are the same:', question);
                continue;
            }

            //The database only allows 255 characters for each option
            if (options.some(option => option.length > 255)) {
                console.warn('Skipped question because an option is too long:', question);
                continue;
            }

            if (question && options.length >= 2 && correctAnswer) {
                questions.push({ question, options, correctAnswer, explanation, difficulty, topic, hints });
            }
        }

        //AI model gives each question a consistent topic name for the topic breakdown
        return await identifyTopics(questions);

    } catch (error) {
        console.error("Fail to generate quiz by AI due to: " + error);
        throw error;
    }
};

/**
 * Generate fill-in-the-blank (word bank cloze) questions
 * @param {string} text - Document text
 * @param {number} numQuestions - Number of questions
 * @param {string} language - Language code for output
 * @returns {Promise<Array<{questionText: string, blanks: Array<string>, distractors: Array<string>, explanation: string, difficulty: string, topic: string, hints: string}>>}
 */
export const generateFillInBlank = async (text, numQuestions = 5, language = 'en') => {
    const isOpenSourceModel = process.env.AI_PROVIDER === 'qwen';
    let inputText = [text.substring(0, 15000)];
    let langInstruction = '';
    let questionsPerRequest = numQuestions;

    if (isOpenSourceModel) {
        inputText = pickShortParagraphFromDocument(text, numQuestions).split('\n\n');
        questionsPerRequest = 2;

    }

    if (language !== 'en') {
        langInstruction = `All questions and answers MUST be written in ${LANGUAGE_NAMES[language] || language}.`;
    }
    

    try {
        const questions = [];

        for (const part of inputText) {
            const promptQuestion = `Generate exactly ${questionsPerRequest} fill-in-the-blank paragraph questions from the following text.
                                    Each question should be 2-4 sentences long and contain 2 to 4 blanks.
                                    ${langInstruction}
                                    Format each question as:
                                    P: [Paragraph text with each blank written inline as {{1}}, {{2}}, {{3}}... in the order they appear]
                                    B1: [The exact word/phrase that correctly fills blank {{1}}]
                                    B2: [The exact word/phrase that correctly fills blank {{2}}]
                                    B3: [The exact word/phrase that correctly fills blank {{3}} - only include as many B lines as there are blanks]
                                    X: [3 to 5 distractor words/phrases, comma separated, that are plausible but WRONG for every blank in this question]
                                    E: [Brief explanation]
                                    D: [Difficulty: easy, medium, or hard]
                                    H: [Hint - A helpful tip that points the learner in the right direction without revealing the answer]
                                    T: [Short topic name this question belongs to, e.g. "React Hooks", "Data Types", "Sorting Algorithms"]

                                    Seperate questions with "---"

                                    Text:
                                    ${part}`;
            
            const generateTextResult = await generateText(promptQuestion);

            if (!generateTextResult) {
                console.error("AI returned empty response for fill-in-the-blank questions generation.");
                continue;
            }

            const partOfQuestions = [];
            const questionBlocks = generateTextResult.split('---').filter(x => x.trim());
            const difficultyLevels = ['easy', 'medium', 'hard'];

            for (const block of questionBlocks) {
                const questionLines = block.trim().split('\n');
                let questionText = "";
                let explanation = "";
                let hints = "";
                let difficulty = "medium";
                let topic = null;
                const blanksByOrder = [];
                let distractors = [];

                for (const line of questionLines) {
                    const questionLineTrim = line.trim();

                    if (questionLineTrim.startsWith('P:')) {
                        questionText = questionLineTrim.substring(2).trim();

                    } else if (questionLineTrim.match(/^B(\d+):/)) {
                        const match = questionLineTrim.match(/^B(\d+):(.*)$/);
                        blanksByOrder[parseInt(match[1])] = match[2].trim();

                    } else if (questionLineTrim.startsWith('X:')) {
                        distractors = questionLineTrim.substring(2).split(',').map(x => x.trim()).filter(Boolean);

                    } else if (questionLineTrim.startsWith('E:')) {
                        explanation = questionLineTrim.substring(2).trim();

                    } else if (questionLineTrim.startsWith('D:')) {
                        const diff = questionLineTrim.substring(2).trim().toLowerCase();
                        if (difficultyLevels.includes(diff)) {
                            difficulty = diff; 
                        }

                    } else if (questionLineTrim.startsWith('H:')) {
                        hints = questionLineTrim.substring(2).trim();

                    } else if (questionLineTrim.startsWith('T:')) {
                        topic = questionLineTrim.substring(2).trim();

                    }
                }

                //Order the blanks spcace by their index so that the blanks[i] lines up with their index in the text
                const blanks = Object.keys(blanksByOrder).sort((a, b) => a - b).map(key => blanksByOrder[key]);

                if (questionText && blanks.length >= 1) {
                    partOfQuestions.push({ questionText, blanks, distractors, explanation, difficulty, topic, hints });
                }
            }

            if (!isOpenSourceModel) {
                questions.push(...partOfQuestions);
                continue;
            }

            const sentences = partOfQuestions.filter(sentence => sentence.questionText.includes('{{1}}')).slice(0, 2);

            if (sentences.length === 0) {
                continue;
            }

            let combinedText = '';
            const combinedBlanks = [];
            const combinedDistractors = [];
            const combinedExplanations = [];


            for (let i = 0; i < sentences.length; i++) {
                combinedText += sentences[i].questionText.replace('{{1}}', `{{${i + 1}}}`) + ' ';
                combinedBlanks.push(sentences[i].blanks[0]);
                combinedDistractors.push(...sentences[i].distractors);
                combinedExplanations.push(sentences[i].explanation);

            }

            questions.push({
                questionText: combinedText.trim(),
                blanks: combinedBlanks,
                distractors: [...new Set(combinedDistractors)].filter(d => !combinedBlanks.includes(d)).slice(0, 5),
                explanation: combinedExplanations.join(' '),
                difficulty: sentences[0].difficulty,
                topic: null,
                hints: sentences[0].hints
            });
        }

        return questions;

    } catch (error) {
        console.error("Fail to generate fill-in-the-blank questions by AI due to: " + error);
        throw error;
    }
};

/**
 * Generate document summary
 * @param {string} text - Document text
 * @param {string} language - Language code for output
 * @returns {Promise<string>}
 */
export const generateSummary = async (text, language = 'en') => {
    const langInstruction = language !== 'en' ? `Your response MUST be written in ${LANGUAGE_NAMES[language] || language}.` : '';
    const promptQuestion = `Provide a brief summary of the following text,
    highlighting the key concept, main ideas, and important points. Please keep the summary clear and well structured.
    ${langInstruction}

    Text:
    ${text.substring(0, 20000)}`;

    try {
        return await generateText(promptQuestion);
    } catch (error) {
        console.error("Fail to create a clear summary from AI due to: " + error);
        throw error;
    }
};

//The different ways Qwen says that the answer is not in the document
export const NOT_FOUND_REPLY = /(couldn.t|could not|can.t|cannot) (find|be found|answer|help|explain)|not (in the|present|contained|discussed|mentioned|provided)|(does not|doesn.t|didn.t) (contain|answer|address|mention|appear|talk)|none of the/i;

/**
 * Chat with AI about the document context
 * @param {string} question - Question from the user
 * @param {Array<Object>} chunks - Relevant document chunks
 * @param {string} language - Language code for output
 * @returns {Promise<string>}
 */
export const chatWithContext = async (question, chunks, language = 'en') => {
    const context = chunks.map((c, i) => `[Chunk ${i + 1}]\n${c.content}`).join('\n\n');
    const langInstruction = language !== 'en' ? `Your answer MUST be written in ${LANGUAGE_NAMES[language] || language}.` : '';

    const promptQuestion = `Based on the following context from a document, analyse the context and answer the user's question.
    If the answer is not in the context, say so.
    ${langInstruction}

    Context:
    ${context}

    Question:
    ${question}

    Answer:`;

    try {
        const answer = await generateText(promptQuestion);

        const notFound = NOT_FOUND_REPLY.test(answer);

        //Use Gemini as a backup when Qwen could not find the answer
        if (notFound && process.env.AI_PROVIDER === 'qwen' && process.env.GEMINI_API_KEY) {
            try {
                console.log("Qwen could not find the answer, asking Gemini.");
                const geminiAnswer = await generateTextWithGemini(`${promptQuestion}
                                                                    If the context does not have the answer, answer briefly from general knowledge. Give only the answer and do not mention the context or the document.`);
                return geminiAnswer || answer;

            } catch (error) {
                //If Gemini fails, keep the answer from Qwen
                console.error("Fail to ask Gemini due to: " + error.message);
            }
        }

        return answer;
    } catch (error) {
        console.error("Fail to chat with the document context due to " + error);
        throw error;
    }
};

/**
 * Explain the specific concept
 * @param {string} concept - Concept to explain
 * @param {string} context - Relevant context
 * @param {string} language - Language code for output
 * @returns {Promise<string>}
 */
export const explainConcept = async (concept, context, language = 'en') => {
    const langInstruction = language !== 'en' ? `Your explanation MUST be written in ${LANGUAGE_NAMES[language] || language}.` : '';
    const promptQuestion = `Explain the concept of ${concept} based on the following context.
    Provide a clear, educational explanation that's easy to make user understand. Include examples if relevant.
    ${langInstruction}

    Context: ${context.substring(0, 10000)}`;

    try {
        return await generateText(promptQuestion);
    } catch (error) {
        console.error("Fail to explain the specific concept due to: " + error);
        throw error;
    }
};
