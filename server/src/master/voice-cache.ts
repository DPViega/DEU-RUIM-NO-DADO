import { createHash } from 'node:crypto';

/** Nome do arquivo de áudio em cache: sha256 de modelo + voz + texto. */
export const audioHash = (model: string, voice: string, text: string) =>
  createHash('sha256').update(`${model}\u0000${voice}\u0000${text}`).digest('hex');

export const isAudioHash = (s: string) => /^[a-f0-9]{64}$/.test(s);

/** Duração estimada de MP3 a 128 kbps. */
export const mp3Ms = (bytes: number) => Math.round((bytes * 8) / 128);
