import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

export default defineConfig(({ command }) => {
  let https
  if (command === 'serve') {
    // Re-export on startup so certificate renewal is picked up automatically.
    // node_modules is ignored by Git; private keys must never enter source control.
    const directory = fileURLToPath(new URL('./node_modules/.cache/indwell-https/', import.meta.url))
    mkdirSync(directory, { recursive: true })
    const certificate = join(directory, 'localhost.pem')
    try {
      execFileSync('dotnet', ['dev-certs', 'https', '--export-path', certificate, '--format', 'Pem', '--no-password'], { stdio: 'pipe' })
    } catch {
      throw new Error('Unable to export the ASP.NET HTTPS development certificate. Run dotnet dev-certs https --trust, then restart Vite.')
    }
    https = {
      cert: readFileSync(certificate),
      key: readFileSync(join(directory, 'localhost.key')),
    }
  }

  return {
    plugins: [react()],
    server: {
      https,
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: 'https://localhost:7277',
          changeOrigin: true,
          secure: false, // Local ASP.NET development certificate only.
        },
      },
    },
  }
})
