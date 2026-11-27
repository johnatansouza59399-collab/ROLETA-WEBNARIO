import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // caminhos relativos: funciona no GitHub Pages, Vercel ou qualquer subpasta
  base: './',
  plugins: [react(), tailwindcss()],
})
