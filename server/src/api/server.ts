import { FastifyInstance } from 'fastify';
import { handleChat, resetSession } from '../agent/engine.js';
import fs from 'fs/promises';
import path from 'path';

export function setupRoutes(server: FastifyInstance) {
    server.get('/', async () => {
        return { status: 'ok', component: 'Vita Bridge' };
    });

    // Chat Endpoint
    server.post('/chat', async (request, reply) => {
        const { prompt } = request.body as { prompt: string };
        if (!prompt) {
            return reply.code(400).send({ error: "Prompt is required" });
        }

        // Set Headers for NDJSON Stream
        reply.raw.setHeader('Content-Type', 'application/x-ndjson');
        reply.raw.setHeader('Transfer-Encoding', 'chunked');

        // Note: reply.raw is the underlying Node.js ServerResponse
        // We write JSON chunks followed by a newline

        try {
            await handleChat(prompt, (event) => {
                reply.raw.write(JSON.stringify(event) + '\n');
            });
        } catch (e) {
            // Error handling inside stream is tricky if headers sent
            const errEvt = { type: 'error', error: "Internal Streaming Error" };
            reply.raw.write(JSON.stringify(errEvt) + '\n');
        } finally {
            reply.raw.end();
        }

        return reply;
    });

    // Control Endpoints
    server.post('/restart', async (request, reply) => {
        const { type } = request.body as { type: 'session' | 'process' };

        if (type === 'process') {
            setTimeout(() => process.exit(0), 500); // Allow response to send
            return { message: "Server process restarting..." };
        } else {
            resetSession();
            return { message: "Chat session history cleared." };
        }
    });

    // Settings Endpoints
    server.get('/models', async () => {
        try {
            const listPath = path.join(process.cwd(), 'list_of_available_models');
            const data = await fs.readFile(listPath, 'utf-8');
            const models = data.split('\n')
                .slice(2) // Skip header
                .map(line => line.split('|')[0].trim())
                .filter(m => m.length > 0);
            return { models };
        } catch (e) {
            return { models: ["gemma-3-12b-it", "gemini-2.0-flash"] }; // Fallback
        }
    });

    server.get('/settings', async () => {
        return {
            apiKey: process.env.GOOGLE_API_KEY || '',
            model: process.env.LLM_MODEL || 'gemini-2.0-flash-exp'
        };
    });

    server.post('/settings', async (request, reply) => {
        const { apiKey, model } = request.body as { apiKey?: string, model?: string };

        try {
            const envPath = path.join(process.cwd(), '.env');
            let envContent = await fs.readFile(envPath, 'utf-8');

            if (apiKey) {
                // Simple regex replacer - purely for prototype
                if (envContent.includes('GOOGLE_API_KEY=')) {
                    envContent = envContent.replace(/GOOGLE_API_KEY=.*/g, `GOOGLE_API_KEY=${apiKey}`);
                } else {
                    envContent += `\nGOOGLE_API_KEY=${apiKey}`;
                }
                process.env.GOOGLE_API_KEY = apiKey;
            }

            if (model) {
                if (envContent.includes('LLM_MODEL=')) {
                    envContent = envContent.replace(/LLM_MODEL=.*/g, `LLM_MODEL=${model}`);
                } else {
                    envContent += `\nLLM_MODEL=${model}`;
                }
                process.env.LLM_MODEL = model;
                resetSession(); // Clear session on model change
            }

            await fs.writeFile(envPath, envContent);
            return { message: "Settings updated.", currentModel: process.env.LLM_MODEL };

        } catch (e: any) {
            return reply.code(500).send({ error: "Failed to update settings" });
        }
    });
}
