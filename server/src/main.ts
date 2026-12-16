import { buildApp } from './app';

const port = Number(process.env.PORT ?? 3001);
const publicUrl = process.env.PUBLIC_URL;
if (process.env.NODE_ENV === 'production' && !publicUrl) {
  console.error('PUBLIC_URL é obrigatório em produção (vai no QR da sala).');
  process.exit(1);
}
const corsOrigins = (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const app = await buildApp({ logger: true, publicUrl, corsOrigins });
await app.fastify.listen({ port, host: '0.0.0.0' });
