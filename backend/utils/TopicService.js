import { GoogleGenAI } from '@google/genai';

//Use Gemini to give each quiz question a clear and consistent topic name
export const identifyTopics = async (questions) => {
    if (!process.env.GEMINI_API_KEY || questions.length === 0) {
        return questions;
    }

    const questionList = questions
        .map((q, i) => `${i + 1}. ${q.question} (Answer: ${q.correctAnswer})`)
        .join('\n');

    const prompt = `Give a short topic name (2 to 4 words) for each quiz question below.
Questions about the same idea MUST use exactly the same topic name.
Reply with one line per question in this format:
1: Topic name

Questions:
${questionList}`;

    try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

        //Thinking is turned off because labelling topics is a simple task, this makes it faster
        const geminiRequest = ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { thinkingConfig: { thinkingBudget: 0 } }
        });

        //Give up after 10 seconds so a slow network does not hold up the quiz
        const timeLimit = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Gemini took too long")), 10000)
        );

        const response = await Promise.race([geminiRequest, timeLimit]);

        for (const line of response.text.split('\n')) {
            const match = line.trim().match(/^(\d+)\s*[:.]\s*(.+)$/);

            if (match && questions[parseInt(match[1]) - 1]) {
                //Remove a leading "a", "an" or "the", e.g. "a Linked List" becomes "Linked List"
                const topic = match[2].trim().replace(/^(a|an|the)\s+/i, '');
                questions[parseInt(match[1]) - 1].topic = topic;
            }
        }

    } catch (error) {
        //If Gemini fails, keep the topic from the quiz generator
        console.error("Fail to identify the topics with Gemini due to: " + error.message);
    }

    return questions;
};
