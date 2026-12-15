import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' keeps assets relative so the build works both at a domain root
// and under /<repo-name>/ on GitHub Pages.
export default defineConfig({
  plugins: [react()],
  base: './',
})
