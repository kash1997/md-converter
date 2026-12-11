import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: {
    // Some PDF/docx helper builds reference `global` in the browser.
    global: 'globalThis',
  },
})
