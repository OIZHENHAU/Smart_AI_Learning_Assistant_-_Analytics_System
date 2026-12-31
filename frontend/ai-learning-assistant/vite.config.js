import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // server: {
  //   port: 3288,
  // },
  server: {
    port: 3288,
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': 'http://localhost:5528',
      '/uploads': 'http://localhost:5528',
    },
  },
})
