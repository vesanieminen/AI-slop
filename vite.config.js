import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rollupOptions: {
      input: { city: 'index.html', northworks: 'northworks/index.html' },
    },
  },
})
