import { createWriteStream, writeFileSync, unlinkSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { execFileSync } from 'child_process';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const CHUNK_SIZE = 2800;

function splitText(text: string): string[] {
  const chunks: string[] = [];
  // Remove excessive whitespace from PDF extraction
  const cleaned = text.replace(/\s+/g, ' ').trim();

  let remaining = cleaned;
  while (remaining.length > 0) {
    if (remaining.length <= CHUNK_SIZE) {
      chunks.push(remaining);
      break;
    }

    // Try to split at a sentence boundary
    let splitAt = CHUNK_SIZE;
    const candidates = ['. ', '! ', '? ', '\n', '; '];
    for (const sep of candidates) {
      const idx = remaining.lastIndexOf(sep, CHUNK_SIZE);
      if (idx > CHUNK_SIZE * 0.5) {
        splitAt = idx + sep.length;
        break;
      }
    }

    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }

  return chunks.filter(c => c.length > 10);
}

async function chunkToMp3(text: string, voice: string, outPath: string): Promise<void> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

  await new Promise<void>((resolve, reject) => {
    const ws = createWriteStream(outPath);
    const readable = tts.toStream(text);
    readable.on('error', reject);
    ws.on('error', reject);
    ws.on('finish', resolve);
    readable.pipe(ws);
  });
}

export async function generateAudio(
  text: string,
  outputPath: string,
  voice = 'es-MX-DaliaNeural',
): Promise<number> {
  const chunks = splitText(text);
  if (chunks.length === 0) throw new Error('No se extrajo texto del PDF.');

  console.log(`  Generando audio: ${chunks.length} fragmentos con voz "${voice}"...`);

  const tmpDir = join(tmpdir(), `ll-audio-${Date.now()}`);
  mkdirSync(tmpDir, { recursive: true });

  const chunkFiles: string[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const chunkPath = join(tmpDir, `chunk-${String(i).padStart(5, '0')}.mp3`);
    await chunkToMp3(chunks[i], voice, chunkPath);
    chunkFiles.push(chunkPath);
    if ((i + 1) % 20 === 0 || i === chunks.length - 1) {
      process.stdout.write(`\r  Progreso: ${i + 1}/${chunks.length} fragmentos`);
    }
  }
  console.log();

  // Concatenate with ffmpeg
  const concatList = join(tmpDir, 'concat.txt');
  writeFileSync(concatList, chunkFiles.map(f => `file '${f}'`).join('\n'));

  try {
    execFileSync('ffmpeg', [
      '-f', 'concat',
      '-safe', '0',
      '-i', concatList,
      '-c', 'copy',
      '-y', outputPath,
    ], { stdio: 'pipe' });
  } catch {
    throw new Error('ffmpeg no encontrado. Instala: sudo apt install ffmpeg  /  brew install ffmpeg');
  }

  // Cleanup
  chunkFiles.forEach(f => { try { unlinkSync(f); } catch {} });
  unlinkSync(concatList);

  // Return estimated duration in seconds (96kbps MP3)
  const { statSync } = await import('fs');
  const bytes = statSync(outputPath).size;
  return Math.round((bytes * 8) / 96000);
}
