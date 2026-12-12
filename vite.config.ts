import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  const isNetlifyStatic = process.env.NETLIFY_STATIC === 'true';
  const outDirName = isNetlifyStatic ? 'netlify-static' : 'dist';

  return {
    base: isNetlifyStatic ? './' : '/',
    define: isNetlifyStatic
      ? {
          'import.meta.env.VITE_STATIC_BUILD': JSON.stringify('true'),
        }
      : undefined,
    build: {
      outDir: outDirName,
      emptyOutDir: true,
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into output dir and writes Netlify SPA _redirects for netlify-static builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const targetDir = path.resolve(__dirname, outDirName);
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(targetDir, 'src/assets');
          if (fs.existsSync(targetDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          if (isNetlifyStatic && fs.existsSync(targetDir)) {
            fs.writeFileSync(path.join(targetDir, '_redirects'), '/* /index.html 200\n', 'utf8');
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
