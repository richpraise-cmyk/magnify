import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

// electron-vite builds three separate programs:
//   main     -> the Node.js side (windows, files, phone remote server)
//   preload  -> a tiny bridge that safely exposes functions to the UI
//   renderer -> the React UI (operator screen, output screen, stage screen)
const alias = { '@shared': resolve('src/shared') }

export default defineConfig({
  main: { resolve: { alias } },
  preload: { resolve: { alias } },
  renderer: {
    plugins: [react()],
    resolve: { alias: { ...alias, '@': resolve('src/renderer/src') } }
  }
})
