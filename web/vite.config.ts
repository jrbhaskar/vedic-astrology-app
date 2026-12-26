import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const PLATFORM_ROUTES = [
  '/api/v1/auth',
  '/api/v1/profiles',
  '/api/v1/remedy-plans',
  '/api/v1/alerts',
  '/api/v1/reports',
]

const proxyConfig: Record<string, { target: string; changeOrigin: boolean }> = {}
for (const route of PLATFORM_ROUTES) {
  proxyConfig[route] = {
    target: 'http://127.0.0.1:5080',
    changeOrigin: true,
  }
}
proxyConfig['/api'] = {
  target: 'http://127.0.0.1:8000',
  changeOrigin: true,
}
proxyConfig['/health'] = {
  target: 'http://127.0.0.1:8000',
  changeOrigin: true,
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: proxyConfig,
  },
})
