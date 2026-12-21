import { test } from 'node:test'
import assert from 'node:assert/strict'
import { command, segments, formatNotes } from '../core.js'
test('only explicit commands trigger actions', () => {
  assert.equal(command(' Yes, delete it! '), 'remove')
  assert.equal(command('Do not delete it'), '')
  assert.equal(command('Done.'), 'save')
})
test('section and page survive sentence splitting', () => {
  const result = segments(
    [{ text: 'Routes', heading: true }, { text: 'One. Two.' }],
    3,
  )
  assert.deepEqual(result.at(-1), { text: 'Two.', section: 'Routes', page: 3 })
  assert.equal(result.length, 3)
})
test('speech chunks preserve long prose', () => {
  const text = 'one two three '.repeat(100).trim()
  const result = segments([{ text }], 1)
  assert.equal(result.map((r) => r.text).join(' '), text)
  assert.ok(result.every((r) => r.text.length <= 190))
})
test('exports preserve the user’s words and location', () => {
  const notes = [{ text: 'Why?', location: 'Page 2', section: 'Routing' }]
  assert.equal(
    formatNotes('Paper', notes, true),
    '# Paper\n\n## Page 2 — Routing\n\nWhy?\n',
  )
  assert.equal(
    formatNotes('Paper', notes),
    'Paper\n\nPage 2 — Routing\n\nWhy?\n',
  )
})
test('sentence offsets map to the original lines including shared lines', () => {
  const runs = [
    { start: 0, length: 5 },
    { start: 6, length: 13 },
  ]
  const [first, second] = segments([{ text: 'First line. Second.', runs }], 1)
  assert.deepEqual(
    first.runs.map((r) => [r.at, r.count]),
    [
      [0, 5],
      [6, 5],
    ],
  )
  assert.equal(second.runs[0].offset, 6)
  assert.equal(second.runs[0].count, 7)
})
import { voices, speechText, passage, trimEdges } from '../voices.js'
test('six distinct presets have independent synthesis rates', () => {
  assert.equal(new Set(voices.map((p) => p.voice)).size, 6)
  assert.ok(voices.every((p) => p.speed >= 0.85 && p.speed <= 1.1))
})
test('technical initialisms are expanded only as standalone words for speech', () => {
  assert.equal(
    speechText('TCP and HTTP use an API. TCPView stays intact.'),
    'T C P and H T T P use an A P I. TCPView stays intact.',
  )
})

test('three male and three female voices with matching model presets', () => {
  for (const [group, code] of [
    ['Women', 'f'],
    ['Men', 'm'],
  ]) {
    const presets = voices.filter((v) => v.group === group)
    assert.equal(presets.length, 3)
    assert.ok(presets.every((p) => p.voice[1] === code))
  }
})
test('spoken passages keep boundaries and exact sentence positions', () => {
  const chunks = segments([{ text: 'First. Second? Third!' }], 1)
  chunks.push({ text: 'Fourth.', page: 2 })
  const block = passage(chunks, 0)
  assert.equal(block.text, 'First. Second? Third!')
  assert.equal(block.end, 3)
  for (const part of block.parts)
    assert.ok(block.text.slice(part.start).startsWith(chunks[part.index].text))
  assert.equal(passage(chunks, 4), undefined)
})
test('long sentences break at a clause and preserve the content', () => {
  const clause = 'The network '.repeat(10).trim() + ','
  const text =
    clause +
    ' and then the sender waits for an acknowledgement before sending another message.'
  const chunks = segments([{ text }], 1)
  assert.equal(chunks[0].text, clause)
  assert.equal(chunks.map((c) => c.text).join(' '), text)
  assert.equal(speechText('Fig. 3, e.g., TCP'), 'Figure 3, for example, T C P')
})
test('only outer silence is shortened, with margins for consonants', () => {
  const samples = new Float32Array(2000)
  samples[400] = 0.3
  samples[1400] = 0.1
  const result = trimEdges(samples, 1000)
  assert.equal(result.length, 1331)
  assert.equal(result[90], samples[400])
  assert.equal(result[1090], samples[1400])
  assert.deepEqual(trimEdges(new Float32Array(10), 1000), new Float32Array(10))
})
import { isLocal } from '../narrator-server.js'
test('native narrator is limited to loopback and the localhost host name', () => {
  assert.equal(isLocal('localhost:4173', '::1'), true)
  assert.equal(isLocal('localhost:4173', '127.0.0.1'), true)
  assert.equal(isLocal('example.com:4173', '127.0.0.1'), false)
  assert.equal(isLocal('localhost:4173', '192.168.1.9'), false)
})
import { localVoices, localPath } from '../local-voices.js'
test('six distinct local narrators use fixed same-origin paths', () => {
  assert.equal(new Set(localVoices.map((v) => v.voice)).size, 6)
  for (const v of localVoices)
    assert.match(localPath(v.voice), /^\/__narrators\/[A-Za-z]+$/)
})
