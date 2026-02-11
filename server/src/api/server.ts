import { FastifyInstance } from 'fastify';
import { handleChat } from '../agent/engine.js';

export function setupRoutes(server: FastifyInstance) {
    server.get('/', async () => {
        return { status: 'ok', component: 'Vita Bridge' };
    });

    server.post('/chat', async (request, reply) => {
        const { prompt } = request.body as { prompt: string };
        if (!prompt) {
            return reply.code(400).send({ error: "Prompt is required" });
        }

        // Stream response logic needs to be handled carefully with Fastify
        // For now, let's just return the full response until streaming is implemented
        const response = await handleChat(prompt);
        return response;
    });
}
