import { localVoices } from './local-voices.js'
import { spawn } from 'node:child_process'
import { existsSync, createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { resolve } from 'node:path'

const lab = resolve('../Voice Lab')
const python = resolve(lab, '.venv/bin/python')

const asset = (name, type) => resolve(lab, name + '-' + type + '.wav')
export function isLocal(host, address) {
  return (
    /^localhost:\d+$/.test(host) &&
    ['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(address)
  )
}
export function narratorServer(server) {
  if (
    !existsSync(python) ||
    !existsSync(resolve(lab, 'base/model.safetensors'))
  )
    return
  const names = localVoices
    .map((v) => v.voice)
    .filter((name) =>
      ['reference', 'preview'].every((type) => existsSync(asset(name, type))),
    )
  if (!names.length) return
  let child
  function start() {
    const proc = spawn(python, ['-u', 'narrator.py'], {
      env: { ...process.env, HF_HUB_OFFLINE: '1' },
    })
    const queue = []
    proc.stderr.resume()
    proc.stdin.on('error', () => {})
    createInterface({ input: proc.stdout }).on('line', (line) => {
      const res = queue.shift()
      if (!res || res.destroyed) return
      if (!line) res.writeHead(503).end()
      else
        res
          .writeHead(200, { 'Content-Type': 'audio/wav' })
          .end(Buffer.from(line, 'base64'))
    })
    proc.on('error', () => {})
    proc.on('close', () => {
      if (child === proc) child = null
      for (const res of queue) res.writeHead(503).end()
    })
    proc.send = (text, res) => {
      queue.push(res)
      proc.stdin.write(JSON.stringify(text) + '\n')
      res.on('close', () => {
        if (!res.writableEnded && queue.every((r) => r.destroyed)) {
          if (child === proc) child = null
          proc.kill()
        }
      })
    }
    return proc
  }
  server.httpServer?.on('close', () => child?.kill())
  server.middlewares.use('/__narrators', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const host = req.headers.host
    if (!isLocal(host, req.socket.remoteAddress))
      return res.writeHead(403).end()
    if (req.method === 'HEAD' && req.url === '/')
      return res.writeHead(204, { 'X-Folio-Voices': names.join(',') }).end()
    const name = req.url.slice(1)
    if (!names.includes(name)) return res.writeHead(404).end()
    if (req.method === 'GET') {
      res.setHeader('Content-Type', 'audio/wav')
      return createReadStream(asset(name, 'preview'))
        .on('error', () => res.destroy())
        .pipe(res)
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'text/plain'
    )
      return res.writeHead(403).end()
    let text = ''
    req.setEncoding('utf8')
    try {
      for await (const part of req) {
        text += part
        if (text.length > 600) return res.writeHead(413).end()
      }
    } catch {
      return res.destroy()
    }
    if (!text.trim()) return res.writeHead(400).end()
    child ??= start()
    child.send([name, text.replace(/\s+/g, ' ')], res)
  })
}
