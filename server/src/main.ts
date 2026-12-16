import { buildApp } from './app';

const port = Number(process.env.PORT ?? 3001);
const app = await buildApp({ logger: true, publicUrl: process.env.PUBLIC_URL });
await app.fastify.listen({ port, host: '0.0.0.0' });
