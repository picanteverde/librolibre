export interface Book {
  slug: string;
  title: string;
  author: string;
  description: string;
  genre: string[];
  language: string;
  year: number;
  addedDate: string;
  pages: number;
  duration: string;
  cover: string;
  pdfUrl: string;
  audioUrl: string;
  featured: boolean;
}
