import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // Tesseract loads the language by its exact filename from langPath.
        assetFileNames: asset => asset.names.includes('eng.traineddata.gz')
          ? 'assets/ocr/[hash]/eng.traineddata.gz'
          : 'assets/[name]-[hash][extname]',
      },
    },
  },
  worker: {
    format: 'es',
    // The package only marks its window bundle as side-effectful. The worker
    // entry also needs to run, since it installs self.onmessage on import.
    plugins: () => [{
      name: 'java-worker-entry',
      transform(code, id) {
        if (id.endsWith('/@live-codes/java-wasm/dist/worker-java.js')) {
          return { code, moduleSideEffects: true }
        }
      },
    }],
  },
  optimizeDeps: { exclude: ['@pydantic/monty', '@jitl/quickjs-singlefile-mjs-release-sync', '@live-codes/java-wasm'] },
})
