import dotenv from 'dotenv';
import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';

//Read the .env file
dotenv.config();

export const SYSTEM_PROMPT = 'You are a helpful AI learning assistant. Answer using the provided document context and follow the requested output format exactly.';

const AI_AGENT = process.env.AI_PROVIDER || 'gemini';

let recorderFunction = null;

export const setCallRecorderFunction = (f) => {
    recorderFunction = f;
};

let aiGenerate;

if (AI_AGENT === 'qwen') {
    //Use Ollama expooses an OpenAI API
    const client = new OpenAI({
        baseUrl: process.env.QWEN_BASE_URL || 'http://localhost:11434/v1',
        apiKey: process.env.QWEN_API_KEY || 'ollama'
    });

    const LLM_MODEL = process.env.QWEN_MODEL || 'qwen-base';
    const NO_THINK = process.env.QWEN_NO_THINK === 'true';

    aiGenerate = async (prompt) => {
        const response = await client.chat.completions.create({
            model: LLM_MODEL,
            messages: [
                { role: 'system', content: SYSTEM_PROMPT },
                { role: 'user', content: NO_THINK ? `${prompt} /no_think` : prompt }
            ],
            temperature: Number(process.env.QWEN_TEMPERATURE || 0.7)
        });
        const text = response.choices[0]?.message?.content || '';
        return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    };

} else if (AI_AGENT === 'gemini') {
    if (!process.env.GEMINI_API_KEY) {
        console.error('GEMINI_API_KEY was not declared in the environment variables.');
        process.exit(1);
    }
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const LLM_MODEL = "gemini-2.5-flash";

    aiGenerate = async (prompt) => {
        const response = await ai.models.generateContent({
            model: LLM_MODEL,
            contents: prompt
        });
        return response.text;
    };

} else {
    console.error(`Unknown AI_AGENT "${AI_AGENT}". Please use qwen LLM model as well.`);
    process.exit(1);
}

console.log(`AI Agent: ${AI_AGENT} was used.`);


export async function generateText(prompt) {
    const aiResponse = await aiGenerate(prompt);

    if (recorderFunction) {
        recorderFunction({
            prompt,
            aiResponse
        });
    }

    return aiResponse;
}

