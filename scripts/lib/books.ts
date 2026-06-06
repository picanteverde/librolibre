import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import type { Book } from '../../src/types/book.ts';

const BOOKS_PATH = join(process.cwd(), 'src/data/books.json');

export function readBooks(): Book[] {
  return JSON.parse(readFileSync(BOOKS_PATH, 'utf-8')) as Book[];
}

export function writeBooks(books: Book[]): void {
  writeFileSync(BOOKS_PATH, JSON.stringify(books, null, 2) + '\n', 'utf-8');
}

export function createSlug(title: string, author: string): string {
  const base = `${title} ${author}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
  return base;
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
