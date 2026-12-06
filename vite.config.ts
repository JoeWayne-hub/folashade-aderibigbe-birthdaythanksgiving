
import { loadEnv, defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import registerGuest from './api/register.js'
import checkInGuest from './api/check-in.js'
import listGuests from './api/admin-guests.js'

type LocalHandler = (request: any, response: any) => Promise<unknown>

function localApiPlugin(mode: string): Plugin {
  const appEnv = loadEnv(mode, process.cwd(), '')
  const handlers: Record<string, LocalHandler> = {
    '/api/register': registerGuest as unknown as LocalHandler,
    '/api/check-in': checkInGuest as unknown as LocalHandler,
    '/api/admin-guests': listGuests as unknown as LocalHandler,
  }

  return {
    name: 'birthday-local-api',
    configureServer(server) {
      Object.assign(process.env, appEnv)
      server.middlewares.use(async (request, response, next) => {
        const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
        const handler = handlers[pathname]
        if (!handler) return next()

        // Keep server-only Supabase values available to API handlers even if
        // Vite has changed process.env after configureServer ran.
        Object.assign(process.env, appEnv)

        let body: unknown
        if (request.method === 'POST') {
          try {
            const chunks: Buffer[] = []
            for await (const chunk of request) chunks.push(Buffer.from(chunk))
            body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          } catch {
            response.statusCode = 400
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify({ error: 'Invalid request body.' }))
            return
          }
        }

        const responseAdapter = {
          status(code: number) {
            response.statusCode = code
            return this
          },
          json(value: unknown) {
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify(value))
          },
        }

        try {
          await handler({ method: request.method, headers: request.headers, body }, responseAdapter)
        } catch (error) {
          console.error('Local API request failed', error)
          if (!response.headersSent) {
            response.statusCode = 500
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify({ error: 'The request could not be completed.' }))
          }
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    localApiPlugin(mode),
  ],
}))
