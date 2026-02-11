import fastify from 'fastify';
import cors from '@fastify/cors';
import dotenv from 'dotenv';
import { setupRoutes } from './api/server.js';

dotenv.config();

const port = Number(process.env.PORT) || 3000;
const server = fastify({ logger: true });

async function main() {
    await server.register(cors, {
        origin: '*', // For development
    });

    setupRoutes(server);

    try {
        await server.listen({ port, host: '0.0.0.0' });
        console.log(`Vita Bridge listening on port ${port}`);
    } catch (err) {
        server.log.error(err);
        process.exit(1);
    }
}

main();
