// Gera uma imagem no PixelLab. Uso: node art/scripts/px.mjs <endpoint> <saida.png> '<json do corpo>' (ou @arquivo.json)
// A chave sai do .env (PIXELLAB_API_KEY) e vai só no cabeçalho. Não loga chave.
import { writeFileSync } from 'node:fs';
process.loadEnvFile('.env');
import { readFileSync } from 'node:fs';
const [endpoint, out, arg] = process.argv.slice(2);
// Corpo grande (imagem base64): passe @arquivo.json
const body = arg.startsWith('@') ? readFileSync(arg.slice(1), 'utf8') : arg;
const res = await fetch(`https://api.pixellab.ai/v2/${endpoint}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.PIXELLAB_API_KEY}` },
  body,
});
const j = await res.json();
if (!res.ok) { console.error('HTTP', res.status, JSON.stringify(j).slice(0, 300)); process.exit(1); }
// Alguns endpoints devolvem um job: espera até ficar pronto.
let r = j;
const jobId = j.background_job_id ?? j.job_id;
if (!r.image && !r.images && jobId) {
  for (let i = 0; i < 90; i++) {
    await new Promise((ok) => setTimeout(ok, 4000));
    const q = await fetch(`https://api.pixellab.ai/v2/background-jobs/${jobId}`, { headers: { authorization: `Bearer ${process.env.PIXELLAB_API_KEY}` } });
    r = await q.json();
    if (r.status === 'completed' || r.status === 'failed') break;
  }
  if (r.status === 'failed') { console.error('job falhou', JSON.stringify(r).slice(0, 300)); process.exit(1); }
  r = r.last_response ?? r.result ?? r.response ?? r;
}
const img = r.image ?? r.images?.[0];
if (!img) { console.error('sem imagem; chaves:', Object.keys(r).join(','), JSON.stringify(r).slice(0, 300)); process.exit(1); }
writeFileSync(out, Buffer.from(img.base64.replace(/^data:image\/\w+;base64,/, ''), 'base64'));
console.log('ok', out, JSON.stringify(j.usage ?? r.usage ?? {}));
