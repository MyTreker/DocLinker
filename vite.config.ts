import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: './', // Relative asset paths for Tauri local loading
  plugins: [react()],
  build: {
    // Tauri manages the dist dir lifecycle; avoid emptyOutDir bulk deletes.
    emptyOutDir: false,
  },
})
