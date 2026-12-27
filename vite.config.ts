import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  base: '/',
  plugins: [react()],
  // `vite build --mode presentation` adds the presentation page's own script to dist/ in a second
  // pass, so the other pages' files stay exactly as they are without it.
  build:
    mode === 'presentation'
      ? { emptyOutDir: false, copyPublicDir: false, rollupOptions: { input: { presentation: 'src/entry-presentation.ts' } } }
      : {},
  test: { environment: 'node', include: ['tests/**/*.test.{ts,tsx}'] },
}));
