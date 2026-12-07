import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // three.js + drei memang besar dan sengaja dimuat di chunk terpisah.
    chunkSizeWarningLimit: 1600,
  },
})
