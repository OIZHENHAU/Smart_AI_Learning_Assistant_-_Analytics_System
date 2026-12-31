import { extractTextFromPDFFile } from '../utils/PdfParse.js';
import { generateText } from '../utils/LLMClient.js';
import { generateQuiz, generateFlashcards, generateFillInBlank, generateSummary } from '../utils/GeminiService.js';

const features = {
    'Generate 5 quiz questions': (text) => generateQuiz(text, 5),
    'Generate 10 lashcards': (text) => generateFlashcards(text, 10),
    'Generate 5 Fill-in-the-blank questions': (text) => generateFillInBlank(text, 5),
    'Generate Summary': (text) => generateSummary(text)
};

//Reads the pdf file you pass in the command
const files = process.argv.slice(2);

//Load the model first so that the loading time is not counted
await generateText('Hello');

const results = {};

for (const [name, generate] of Object.entries(features)) {
    console.log(`Testing ${name}...`);
    let totalTime = 0;

    for (const file of files) {
        const document = await extractTextFromPDFFile(file);

        const startTime = Date.now();
        await generate(document.text);
        totalTime += (Date.now() - startTime) / 1000;
    }

    results[name] = { 'Average time': Number((totalTime / files.length).toFixed(2)) };
}

//Show all the results in one table
console.table(results);
