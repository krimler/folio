export const voices = [
  {
    name: 'The Pioneer',
    group: 'Men',
    voice: 'bm_fable',
    speed: 0.98,
    style: 'British · Reflective',
  },
  {
    name: 'The Architect',
    group: 'Men',
    voice: 'am_michael',
    speed: 1,
    style: 'American · Conversational',
  },
  {
    name: 'The Logician',
    group: 'Men',
    voice: 'am_fenrir',
    speed: 0.96,
    style: 'American · Deliberate',
  },
  {
    name: 'The Visionary',
    group: 'Women',
    voice: 'af_heart',
    speed: 1,
    style: 'American · Warm',
  },
  {
    name: 'The Professor',
    group: 'Women',
    voice: 'bf_emma',
    speed: 0.98,
    style: 'British · Measured',
  },
  {
    name: 'The Engineer',
    group: 'Women',
    voice: 'af_bella',
    speed: 1.02,
    style: 'American · Lively',
  },
]
export const previewText =
  'Imagine you send a message to a friend. How does it get there, and what happens if part of it goes missing?'
export function speechText(text) {
  return text
    .replace(/\be\.g\.,?\s/gi, 'for example, ')
    .replace(/\bi\.e\.,?\s/gi, 'that is, ')
    .replace(/\bFig\.\s*(?=\d)/g, 'Figure ')
    .replace(
      /\b(?:TCP|UDP|CPU|GPU|API|PDF|HTTP|HTML|DNS|SQL|AI|LLM|IEEE|ACM)\b/g,
      (token) => token.split('').join(' '),
    )
}

// Give the model context across short sentences without losing sentence navigation.
export function passage(chunks, index) {
  const first = chunks[index]
  if (!first) return
  let text = first.text,
    end = index + 1
  const parts = [{ index, start: 0 }]
  while (end < chunks.length && /[.!?]$/.test(text)) {
    const next = chunks[end]
    if (
      next.page !== first.page ||
      next.section !== first.section ||
      next.paragraph !== first.paragraph ||
      text.length + 1 + next.text.length > 180
    )
      break
    parts.push({ index: end, start: text.length + 1 })
    text += ' ' + next.text
    end++
  }
  return { text, parts, end }
}

// Keep a quiet margin for soft consonants and a short breath between passages.
export function trimEdges(samples, rate) {
  const voiced = (sample) => Math.abs(sample) > 0.003
  const first = samples.findIndex(voiced)
  if (first < 0) return samples
  const last = samples.findLastIndex(voiced)
  return samples.subarray(
    Math.max(0, first - Math.round(rate * 0.09)),
    last + 1 + Math.round(rate * 0.24),
  )
}
