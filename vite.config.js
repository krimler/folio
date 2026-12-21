import { narratorServer } from './narrator-server.js'
// Let the local speech worker use multiple CPU threads when supported.
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}
export default {
  plugins: [
    {
      name: 'local-narrators',
      configureServer: narratorServer,
      configurePreviewServer: narratorServer,
    },
  ],
  server: { headers },
  preview: { headers },
}
