import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.GOOGLE_API_KEY || '';
console.log(`Loaded API Key: ${apiKey.substring(0, 8)}... (Length: ${apiKey.length})`);
const genAI = new GoogleGenerativeAI(apiKey);

async function listModels() {
    try {
        const models = await genAI.getGenerativeModel({ model: "gemini-1.5-flash" }).apiKey; // Hack to check client
        // Actually there isn't a direct listModels on the client in some versions, but let's try the fetch approach if SDK doesn't support it directly or use what I know
        // Wait, the SDK has a ModelManager? No.
        // Let's use the REST API manually if needed, or check docs memory.
        // Actually, let's just try to run a simple generateContent with 'gemini-1.5-flash-001' which is a specific version.

        // Better yet, I'll try to use the `listModels` method if it exists on the generic client? 
        // It seems `@google/generative-ai` doesn't expose listModels in the high level client easily.

        // I will try `gemini-1.5-flash-001` and `gemini-pro` in a test script.

        const modelNames = ["gemini-1.5-flash", "gemini-1.5-flash-001", "gemini-1.5-flash-latest", "gemini-pro", "gemini-1.0-pro"];

        console.log("Testing models...");

        for (const name of modelNames) {
            try {
                const model = genAI.getGenerativeModel({ model: name });
                await model.generateContent("Test");
                console.log(`✅ ${name} IS AVAILABLE`);
            } catch (e: any) {
                console.log(`❌ ${name} failed: ${e.message.split('[')[0]}`); // Short error
            }
        }

    } catch (error) {
        console.error("Error:", error);
    }
}

listModels();
