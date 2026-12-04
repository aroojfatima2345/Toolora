import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In production, Vercel runs the files in /api as serverless functions.
// `vite dev` does not — without this plugin it serves /api/transcript.js as a
// plain JavaScript file (HTTP 200), which the transcript page used to treat as
// a successful empty result and crash. This mounts the same handlers locally.
const DEV_API_ROUTES = { '/api/transcript': '/api/transcript.js' }

function devApi() {
  return {
    name: 'toolora-dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost')
        const file = DEV_API_ROUTES[url.pathname]
        if (!file) return next()
        try {
          const { default: handler } = await server.ssrLoadModule(file)
          const vreq = Object.assign(req, { query: Object.fromEntries(url.searchParams) })
          const vres = Object.assign(res, {
            status(code) {
              res.statusCode = code
              return vres
            },
            json(body) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify(body))
              return vres
            },
          })
          await handler(vreq, vres)
        } catch (err) {
          server.config.logger.error(`[dev-api] ${url.pathname}: ${err?.stack || err}`)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: 'The local API crashed. Check the terminal running `npm run dev`.' }))
          }
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devApi()],
})
