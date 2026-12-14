import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  ...(mode === 'android' && {
    define: { 'import.meta.env.VITE_GAME_MODE': JSON.stringify('local') },
    build: { outDir: 'dist-android', target: 'chrome120' },
  }),
}))
