import dotenv from 'dotenv';
import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';

//Read the .env file
dotenv.config();

const SYSTEM_PROMPT = 'You are a helpful AI learning assistant. Answer using the provided document context and follow the requested output format exactly.';
const AI_AGENT = process.env.AI_PROVIDER || 'gemini';

let aiPromptGenerate;

if (AI_AGENT === 'qwen') {
    //Ollama exposes an OpenAI-compatible API
    const client = new OpenAI({
        baseURL: process.env.QWEN_BASE_URL || 'http://localhost:11434/v1',
        apiKey: process.env.QWEN_API_KEY || 'ollama',
        timeout: 75000
    });

    const LLM_MODEL = process.env.QWEN_MODEL || 'qwen-assistant';

    aiPromptGenerate = async (prompt) => {
        //Try 2 times in case the model gives an empty answer or the request fails once
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                const response = await client.chat.completions.create({
                    model: LLM_MODEL,
                    messages: [
                        { role: 'system', content: SYSTEM_PROMPT },
                        { role: 'user', content: prompt }
                    ],
                    temperature: Number(process.env.QWEN_TEMPERATURE || 0.7),
                    max_tokens: 3000
                });
                
                const text = response.choices[0]?.message?.content || '';
                const answer = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

                if (answer) {
                    return answer;
                }
                console.warn(`Qwen returned an empty answer (attempt ${attempt}).`);

            } catch (error) {
                console.error(`Qwen request failed (attempt ${attempt}): ${error.message}`);

                if (attempt === 2) {
                    const aiError = new Error('The AI service is not available right now. Please make sure Ollama is running and try again.');
                    aiError.statusCode = 503;
                    throw aiError;
                }
            }
        }

        const emptyError = new Error('The AI returned an empty answer. Please try again.');
        emptyError.statusCode = 502;
        throw emptyError;
    };

} else if (AI_AGENT === 'gemini') {

    if (!process.env.GEMINI_API_KEY) {
        console.error('GEMINI_API_KEY was not declared in the environment variables.');
        process.exit(1);
    }
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const LLM_MODEL = "gemini-2.5-flash";

    aiPromptGenerate = async (prompt) => {
        const response = await ai.models.generateContent({
            model: LLM_MODEL,
            contents: prompt
        });
        return response.text;
    };

} else {
    console.error(`Unknown AI_PROVIDER "${AI_AGENT}". Please use "qwen" or "gemini".`);
    process.exit(1);
}

console.log(`AI Agent: ${AI_AGENT} was used.`);


export async function generateText(prompt) {
    return await aiPromptGenerate(prompt);
}

//Ask Gemini directly, used as a backup when Qwen could not find the answer
export async function generateTextWithGemini(prompt) {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { httpOptions: { timeout: 20000 } } //give up after 20 seconds
    });

    return response.text;
}
