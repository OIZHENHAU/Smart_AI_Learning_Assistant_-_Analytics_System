import { extractTextFromPDFFile } from '../utils/PdfParse.js';
import { chunkText, findRelevantChunks } from '../utils/TextChunker.js';
import { generateText } from '../utils/LLMClient.js';

const questions = [
    'What is a dictionary in Python?',
    'How does a while loop work?',
    'What is recursion?',
    'How do you handle exceptions with try and except?',
    'What is class inheritance?',
    'How do you open and read a file?',
    'What is a list comprehension?',
    'What does the return statement do in a function?'
];

//Ask one question and return the time taken in seconds
async function measureTime(chunks, question) {
    const context = chunks.map(chunk => chunk.content).join('\n\n');
    const prompt = `Answer the question using the context.\n\nContext:\n${context}\n\nQuestion:\n${question}`;

    const startTime = Date.now();
    await generateText(prompt);
    return (Date.now() - startTime) / 1000;
}

const document = await extractTextFromPDFFile(process.argv[2]);
const oldChunks = chunkText(document.text, 1000, 100);
const newChunks = chunkText(document.text, 300, 50);

//Load the model first so that the loading time is not counted
await generateText('Hello');

let oldChunkTotalTime = 0;
let newChunkTotalTime = 0;
const results = {};

for (const question of questions) {
    const oldChunkTime = await measureTime(findRelevantChunks(oldChunks, question, 3), question);
    const newChunkTime = await measureTime(findRelevantChunks(newChunks, question, 5), question);

    oldChunkTotalTime += oldChunkTime;
    newChunkTotalTime += newChunkTime;

    results[question] = { 
        'Before Changes': Number(oldChunkTime.toFixed(2)), 
        'After Changes': Number(newChunkTime.toFixed(2)) 
    };
}

const oldChunkAverageTime = oldChunkTotalTime / questions.length;
const newChunkAverageTime = newChunkTotalTime / questions.length;
const improvement = (oldChunkAverageTime - newChunkAverageTime) / oldChunkAverageTime * 100;

results['AVERAGE'] = {
    'Before Changes': Number(oldChunkAverageTime.toFixed(2)), 
    'After Changes': Number(newChunkAverageTime.toFixed(2)) 
};

//Show all the results in one table
console.table(results);
console.log(`About ${improvement.toFixed(1)}% of the improvements.`);
