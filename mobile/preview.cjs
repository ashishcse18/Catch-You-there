const http = require('node:http')
const path = require('node:path')
const fs = require('node:fs')
const root = path.resolve(__dirname, 'dist')
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}
const open = process.argv.includes('--open')
const url = 'http://127.0.0.1:8087'
function ready() {
  console.log('LiveTrack preview at ' + url)
  if (open && process.platform === 'win32') {
    require('node:child_process').spawn('explorer.exe', [url], { windowsHide: true })
  }
}
http
  .createServer((req, res) => {
    try {
      const route = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      const file = path.resolve(
        root,
        '.' + (route === '/' || route === '/pair' ? '/index.html' : route),
      )
      if (!file.startsWith(root + path.sep) || !fs.statSync(file).isFile()) throw Error()
      res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream')
      res.setHeader('X-LiveTrack-Preview', '1')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      if (req.method === 'HEAD') return res.end()
      const stream = fs.createReadStream(file)
      stream.on('error', () => res.destroy())
      stream.pipe(res)
    } catch {
      res.writeHead(404)
      res.end('Run npm run build:web first.')
    }
  })
  .on('error', async (error) => {
    if (error.code !== 'EADDRINUSE' || !open) throw error
    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'error',
      signal: AbortSignal.timeout(2500),
    }).catch(() => null)
    if (response?.headers.get('X-LiveTrack-Preview') === '1') return ready()
    console.error('Port 8087 is being used by another application. Close it and try again.')
    process.exitCode = 1
  })
  .listen(8087, '127.0.0.1', ready)
