#!/usr/bin/env tsx
import { Command } from 'commander';
import { existsSync, copyFileSync, mkdirSync } from 'fs';
import { join, basename, extname } from 'path';
import { execSync } from 'child_process';
import { extractMetadata } from './extract-metadata.ts';
import { generateAudio } from './generate-audio.ts';
import { uploadRelease } from './upload-release.ts';
import { readBooks, writeBooks, createSlug, formatDuration, today } from './lib/books.ts';
import type { Book } from '../src/types/book.ts';

const program = new Command();

program
  .name('add-book')
  .description('Agrega un libro a LibroLibre (PDF + audiolibro)')
  .requiredOption('--pdf <path>', 'Ruta al archivo PDF')
  .requiredOption('--repo <owner/repo>', 'Repositorio GitHub (ej: picanteverde/librolibre)')
  .option('--title <title>', 'Título del libro (sobreescribe el del PDF)')
  .option('--author <author>', 'Autor (sobreescribe el del PDF)')
  .option('--genre <genres>', 'Géneros separados por coma (ej: "Novela,Thriller")')
  .option('--description <desc>', 'Descripción del libro')
  .option('--year <year>', 'Año de publicación')
  .option('--language <lang>', 'Código de idioma', 'es')
  .option('--voice <voice>', 'Voz de Edge TTS', 'es-MX-DaliaNeural')
  .option('--featured', 'Marcar como destacado', false)
  .option('--no-audio', 'Omitir generación de audiolibro')
  .option('--no-push', 'No hacer git push al final')
  .parse();

const opts = program.opts<{
  pdf: string;
  repo: string;
  title?: string;
  author?: string;
  genre?: string;
  description?: string;
  year?: string;
  language: string;
  voice: string;
  featured: boolean;
  audio: boolean;
  push: boolean;
}>();

async function main() {
  if (!existsSync(opts.pdf)) {
    console.error(`Error: no se encuentra el archivo "${opts.pdf}"`);
    process.exit(1);
  }

  const coversDir = join(process.cwd(), 'public/covers');
  const tmpDir = join(process.cwd(), '.tmp-books');
  mkdirSync(tmpDir, { recursive: true });

  console.log('\nLibroLibre — Agregando libro...\n');

  // 1. Extract metadata
  console.log('1/4 Extrayendo metadatos del PDF...');
  const meta = await extractMetadata(opts.pdf, coversDir, '__tmp__');

  const title = opts.title || meta.title;
  const author = opts.author || meta.author || 'Desconocido';
  const slug = createSlug(title, author);
  const genres = opts.genre ? opts.genre.split(',').map(g => g.trim()) : ['Sin clasificar'];
  const description = opts.description || '';
  const year = opts.year ? parseInt(opts.year) : 0;

  console.log(`   Título : ${title}`);
  console.log(`   Autor  : ${author}`);
  console.log(`   Slug   : ${slug}`);
  console.log(`   Páginas: ${meta.pages}`);

  // Rename cover to final slug
  let coverRelPath = 'covers/placeholder.svg';
  if (meta.coverPath) {
    const finalCover = join(coversDir, `${slug}.jpg`);
    const { renameSync } = await import('fs');
    try { renameSync(meta.coverPath, finalCover); } catch { copyFileSync(meta.coverPath, finalCover); }
    coverRelPath = `covers/${slug}.jpg`;
  }

  // 2. Generate audio
  let audioPath = '';
  let durationSecs = 0;

  if (opts.audio) {
    console.log('\n2/4 Generando audiolibro...');
    audioPath = join(tmpDir, `${slug}.mp3`);
    durationSecs = await generateAudio(meta.text, audioPath, opts.voice);
    console.log(`   Duración estimada: ${formatDuration(durationSecs)}`);
  } else {
    console.log('\n2/4 Audiolibro omitido (--no-audio).');
  }

  // 3. Upload to GitHub Releases
  console.log('\n3/4 Subiendo archivos a GitHub Releases...');
  const pdfDest = join(tmpDir, `${slug}.pdf`);
  copyFileSync(opts.pdf, pdfDest);

  const { pdfUrl, audioUrl } = uploadRelease(
    opts.repo,
    slug,
    title,
    pdfDest,
    audioPath || pdfDest, // upload pdf twice if no audio (placeholder)
  );

  // 4. Update books.json
  console.log('\n4/4 Actualizando catálogo...');
  const books = readBooks();

  if (books.find(b => b.slug === slug)) {
    console.error(`Error: ya existe un libro con slug "${slug}". Usa un título diferente.`);
    process.exit(1);
  }

  const book: Book = {
    slug,
    title,
    author,
    description,
    genre: genres,
    language: opts.language,
    year,
    addedDate: today(),
    pages: meta.pages,
    duration: opts.audio ? formatDuration(durationSecs) : '',
    cover: coverRelPath,
    pdfUrl,
    audioUrl: opts.audio ? audioUrl : '',
    featured: opts.featured,
  };

  books.push(book);
  writeBooks(books);

  console.log('   books.json actualizado.');

  // Git commit + push
  if (opts.push) {
    console.log('\nHaciendo commit y push...');
    execSync('git add src/data/books.json public/covers/', { stdio: 'inherit' });
    execSync(`git commit -m "feat: add book '${title}'"`, { stdio: 'inherit' });
    execSync('git push', { stdio: 'inherit' });
    console.log('   Deploy en curso (GitHub Actions).');
  }

  // Cleanup tmp
  const { rmSync } = await import('fs');
  try { rmSync(tmpDir, { recursive: true }); } catch {}

  console.log(`\nListo! "${title}" agregado a LibroLibre.\n`);
}

main().catch(err => {
  console.error('\nError:', err.message);
  process.exit(1);
});
