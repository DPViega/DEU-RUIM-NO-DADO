import { existsSync, mkdirSync, readFileSync, renameSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Voice, VoiceLine, VoiceResult } from '@drnd/shared';
import { audioHash, mp3Ms } from './voice-cache';

/** Escreve em .tmp e renomeia: /audio nunca serve arquivo pela metade (fica 1 ano no cache do navegador). */
function writeAtomic(file: string, data: Buffer) {
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, file);
}
/** Marca uso recente: a limpeza apaga só o que ficou sem uso. */
function touch(file: string) { try { const t = new Date(); utimesSync(file, t, t); } catch { /* corrida com a limpeza */ } }

/** model/settings/previousText: ajuste por voz (voz clonada pede modelo mais fiel e contexto para não errar o começo). */
export type Cast = Record<string, { voiceId: string; style?: string; model?: string; settings?: Record<string, number | boolean>; previousText?: string }>;
type Opts = { apiKey: string; model: string; cast: Cast; cacheDir: string; fetch?: typeof fetch };

/**
 * Vozes do ElevenLabs. Cada fala usa a voz do personagem no elenco (server/content/cast.json).
 * Fala por fala vai para o cache em disco; a cena junta as falas num MP3 só (frames MP3 concatenam).
 */
export class ElevenLabsVoice implements Voice {
  name: string;
  constructor(private o: Opts) { this.name = `elevenlabs:${o.model}`; mkdirSync(o.cacheDir, { recursive: true }); }

  async speak(lines: VoiceLine[], signal: AbortSignal): Promise<VoiceResult> {
    const parts: Buffer[] = [];
    const hashes: string[] = [];
    let chars = 0;
    for (const l of lines) {
      const v = this.o.cast[l.speaker];
      const voiceId = v?.voiceId;
      const model = v?.model ?? this.o.model;
      const text = l.text.trim();
      if (!voiceId || !text) continue;
      // Ajuste por voz entra na chave do cache: mudar a configuração gera áudio novo.
      const h = audioHash(model, voiceId, v?.model ? JSON.stringify([text, v.settings ?? null, v.previousText ?? null]) : text);
      const file = join(this.o.cacheDir, `${h}.mp3`);
      if (!existsSync(file)) {
        const res = await (this.o.fetch ?? fetch)(
          `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
          {
            method: 'POST',
            signal,
            headers: { 'content-type': 'application/json', 'xi-api-key': this.o.apiKey, accept: 'audio/mpeg' },
            body: JSON.stringify(v?.model
              ? { text, model_id: model, voice_settings: v.settings, previous_text: v.previousText }
              : { text, model_id: model, language_code: 'pt' }),
          },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        writeAtomic(file, Buffer.from(await res.arrayBuffer()));
        chars += text.length;
      } else touch(file);
      parts.push(readFileSync(file));
      hashes.push(h);
    }
    if (!parts.length) return { clip: null, chars };
    if (parts.length === 1) return { clip: { hash: hashes[0], ms: mp3Ms(parts[0].length) }, chars };
    const all = Buffer.concat(parts);
    const hash = audioHash(this.o.model, 'cena', hashes.join(','));
    const file = join(this.o.cacheDir, `${hash}.mp3`);
    if (!existsSync(file)) writeAtomic(file, all); else touch(file);
    return { clip: { hash, ms: mp3Ms(all.length) }, chars };
  }
}
