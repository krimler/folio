import { localPath } from './local-voices.js'
import { speechText } from './voices.js'
const localRequests = new Set()
let worker,
  pending = [],
  prepared,
  url
const audio = new Audio()
export function stopNeural(clear = false) {
  audio.pause()
  audio.onended = audio.ontimeupdate = audio.onerror = null
  audio.removeAttribute('src')
  if (url) URL.revokeObjectURL(url)
  url = null
  if (clear) {
    for (const controller of localRequests) controller.abort()
    worker?.terminate()
    worker = prepared = null
    for (const resolve of pending) resolve(null)
    pending = []
  }
}
function request(text, voice) {
  if (voice.local) {
    const controller = new AbortController()
    localRequests.add(controller)
    return fetch(localPath(voice.voice), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: speechText(text),
      signal: controller.signal,
    })
      .then((r) =>
        r.ok && r.headers.get('Content-Type') === 'audio/wav' ? r.blob() : null,
      )
      .catch(() => null)
      .finally(() => localRequests.delete(controller))
  }
  if (!worker) {
    worker = new Worker(new URL('./speech.worker.js', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (e) => pending.shift()(e.data)
    worker.onerror = () => stopNeural(true)
  }
  return new Promise((resolve) => {
    pending.push(resolve)
    worker.postMessage({ text, voice, base: new URL('.', location.href).href })
  })
}
export async function narrate({
  text,
  voice,
  rate,
  next,
  current,
  end,
  progress,
  ready,
  fail,
}) {
  try {
    const result =
      prepared?.text === text && prepared.voice === voice
        ? prepared.result
        : request(text, voice)
    prepared = null
    const blob = await result
    if (!current()) return
    if (!blob) throw Error('No audio')
    audio.src = url = URL.createObjectURL(blob)
    audio.playbackRate = rate
    audio.onended = end
    audio.onerror = fail
    audio.ontimeupdate = () => progress(audio.currentTime / audio.duration)
    await audio.play()
    if (!current()) return
    ready()
    if (next) prepared = { text: next, voice, result: request(next, voice) }
  } catch {
    if (current()) fail()
  }
}
