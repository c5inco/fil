import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import localServer from './server/local/vite.js';

/* model-viewer loads its meshopt decoder with a classic <script>, which can't
   run meshoptimizer's ES module build. Serve the package's UMD build instead,
   at a .js path (src/modelViewer.js). */
// LiteRT's classic loader also needs its matching .wasm beside it.
function runtimeAsset(fileName, path) {
  const file = createRequire(import.meta.url).resolve(path);
  return {
    name: fileName,
    configureServer(server) {
      server.middlewares.use(`/${fileName}`, (req, res) => {
        res.setHeader(
          'Content-Type',
          fileName.endsWith('.wasm') ? 'application/wasm' : 'text/javascript',
        );
        res.end(readFileSync(file));
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName,
        source: readFileSync(file),
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    localServer(),
    runtimeAsset('meshopt_decoder.js', 'meshoptimizer/decoder.cjs'),
    ...['js', 'wasm'].map((ext) => {
      const file = `litert_wasm_internal.${ext}`;
      return runtimeAsset(file, `@litertjs/core/wasm/${file}`);
    }),
  ],
  // Nothing from .env files goes into the app: they hold provider keys, and
  // only the server reads them (server/keys.js).
  envDir: false,
  server: {
    host: '127.0.0.1',
    port: Number(process.env.PORT) || 4747,
    strictPort: true,
    cors: false,
  },
  // Loaded late; bundled up front so their first use doesn't reload the page.
  optimizeDeps: { include: ['pdfjs-dist'] },
  build: {
    chunkSizeWarningLimit: 4000,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules\/(react|react-dom|scheduler)\//,
            },
            { name: 'three', test: /node_modules\/three\// },
          ],
        },
      },
    },
  },
});
