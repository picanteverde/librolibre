import { execSync, execFileSync } from 'child_process';
import { existsSync, mkdirSync, readdirSync, renameSync, unlinkSync } from 'fs';
import { basename, extname, join } from 'path';
import { tmpdir } from 'os';

export interface PdfMetadata {
  title: string;
  author: string;
  pages: number;
  text: string;
  coverPath: string | null;
}

export async function extractMetadata(
  pdfPath: string,
  coversDir: string,
  slug: string,
): Promise<PdfMetadata> {
  // Dynamic import avoids ESM/CJS issues with pdf-parse
  const { default: pdfParse } = await import('pdf-parse/lib/pdf-parse.js');
  const { readFileSync } = await import('fs');

  const buffer = readFileSync(pdfPath);
  const data = await pdfParse(buffer);

  const meta: PdfMetadata = {
    title: (data.info?.Title as string) || basename(pdfPath, extname(pdfPath)),
    author: (data.info?.Author as string) || '',
    pages: data.numpages,
    text: data.text,
    coverPath: null,
  };

  // Extract cover with pdftoppm (poppler-utils)
  try {
    const tmpDir = join(tmpdir(), `ll-cover-${Date.now()}`);
    mkdirSync(tmpDir, { recursive: true });
    const prefix = join(tmpDir, 'cover');

    execFileSync('pdftoppm', ['-jpeg', '-f', '1', '-l', '1', '-r', '150', pdfPath, prefix]);

    // pdftoppm creates cover-1.jpg or cover-01.jpg
    const files = readdirSync(tmpDir).filter(f => f.endsWith('.jpg') || f.endsWith('.jpeg'));
    if (files.length > 0) {
      mkdirSync(coversDir, { recursive: true });
      const dest = join(coversDir, `${slug}.jpg`);
      renameSync(join(tmpDir, files[0]), dest);
      meta.coverPath = dest;
    }
  } catch {
    console.warn('  [advertencia] pdftoppm no encontrado — se usará portada de reemplazo.');
    console.warn('  Instala poppler-utils: sudo apt install poppler-utils  /  brew install poppler');
  }

  return meta;
}
