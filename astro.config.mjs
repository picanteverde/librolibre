import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';

export default defineConfig({
  site: 'https://picanteverde.github.io',
  base: '/librolibre',
  integrations: [tailwind()],
  output: 'static',
});
