import { voices, speechText, trimEdges } from './voices.js'
import { KokoroTTS } from 'kokoro-js'
import { env } from '@huggingface/transformers'

let model
async function generate({ text, voice, base }) {
  if (!model) {
    env.allowLocalModels = true
    env.allowRemoteModels = false
    env.localModelPath = base
    env.useBrowserCache = false
    env.backends.onnx.wasm.wasmPaths = base + 'speech/'
    env.backends.onnx.wasm.numThreads = self.crossOriginIsolated
      ? Math.min(4, navigator.hardwareConcurrency || 1)
      : 1
    // The browser build looks up voice files by their canonical Hub URL.
    const cache = await caches.open('kokoro-voices')
    for (const { voice: name } of voices) {
      const key =
        'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/voices/' +
        name +
        '.bin'
      await cache.put(key, await fetch(base + 'speech/' + name + '.bin'))
    }
    model = await KokoroTTS.from_pretrained('speech', {
      dtype: 'fp32',
      device: 'wasm',
    })
  }
  const audio = await model.generate(speechText(text), voice)
  audio.audio = trimEdges(audio.audio, audio.sampling_rate).slice()
  postMessage(audio.toBlob())
}
let queue = Promise.resolve()
onmessage = ({ data }) => {
  queue = queue
    .then(() => generate(data))
    .catch((error) => {
      console.error(error)
      postMessage(null)
    })
}
