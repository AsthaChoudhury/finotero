import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Spring Boot runs on :8080. Proxying keeps the frontend on relative
    // /api/... paths, so no CORS round-trip in dev.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
