import { voices, previewText, trimEdges } from './voices.js'
import { mkdir, copyFile, writeFile, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
const root = 'public/speech/'
const url =
  'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/'
await mkdir(root + 'onnx', { recursive: true })
for (const name of [
  'config.json',
  'tokenizer_config.json',
  'tokenizer.json',
  'onnx/model.onnx',
]) {
  if (existsSync(root + name)) continue
  const response = await fetch(url + name)
  if (!response.ok) throw Error('Cannot download ' + name)
  const data = Buffer.from(await response.arrayBuffer())
  if (
    name.endsWith('.onnx') &&
    createHash('sha256').update(data).digest('hex') !==
      '8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb'
  )
    throw Error('Incomplete speech model')
  await writeFile(root + name, data)
}
for (const ext of ['wasm', 'mjs']) {
  const name = 'ort-wasm-simd-threaded.jsep.' + ext
  await copyFile(
    'node_modules/@huggingface/transformers/dist/' + name,
    root + name,
  )
}
for (const { voice } of voices)
  await copyFile(
    'node_modules/kokoro-js/voices/' + voice + '.bin',
    root + voice + '.bin',
  )

// Render the comparison clips once so switching voices doesn't wait for inference.
let model
for (const profile of voices) {
  const path = root + profile.voice + '.wav'
  const key = createHash('sha256')
    .update(JSON.stringify([profile, previewText, 2]))
    .digest('hex')
  const stamp = path + '.sha256'
  if (
    existsSync(path) &&
    existsSync(stamp) &&
    (await readFile(stamp, 'utf8')) === key
  )
    continue
  if (!model) {
    const { env } = await import('@huggingface/transformers')
    const { KokoroTTS } = await import('kokoro-js')
    env.allowRemoteModels = false
    env.localModelPath = process.cwd() + '/public/'
    model = await KokoroTTS.from_pretrained('speech', {
      dtype: 'fp32',
      device: 'cpu',
    })
  }
  const audio = await model.generate(previewText, profile)
  audio.audio = trimEdges(audio.audio, audio.sampling_rate).slice()
  await writeFile(path, Buffer.from(audio.toWav()))
  await writeFile(stamp, key)
}
