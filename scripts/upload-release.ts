import { execSync } from 'child_process';

export interface ReleaseUrls {
  pdfUrl: string;
  audioUrl: string;
}

export function uploadRelease(
  repo: string,
  slug: string,
  title: string,
  pdfPath: string,
  audioPath: string,
): ReleaseUrls {
  const tag = `book-${slug}`;

  console.log(`  Creando release "${tag}" en ${repo}...`);
  execSync(
    `gh release create "${tag}" --title "${title}" --notes "Libro añadido a LibroLibre." --repo "${repo}"`,
    { stdio: 'pipe' },
  );

  console.log('  Subiendo PDF y MP3...');
  execSync(
    `gh release upload "${tag}" "${pdfPath}" "${audioPath}" --repo "${repo}"`,
    { stdio: 'inherit' },
  );

  const pdfFilename = pdfPath.split('/').pop()!;
  const audioFilename = audioPath.split('/').pop()!;

  const [owner, repoName] = repo.split('/');
  const base = `https://github.com/${owner}/${repoName}/releases/download/${tag}`;

  return {
    pdfUrl: `${base}/${pdfFilename}`,
    audioUrl: `${base}/${audioFilename}`,
  };
}
