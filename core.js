const commands = {
  pause: 'pause',
  resume: 'play',
  'take a note': 'note',
  done: 'save',
  'go back': 'back',
  'read that again': 'repeat',
  'skip this section': 'next',
  'finish reading': 'finish',
  'yes delete it': 'remove',
  'no keep it': 'keep',
  'read again': 'restart',
}
export const phrases = Object.keys(commands)
export function command(text) {
  return (
    commands[
      text
        .toLowerCase()
        .replace(/[.,!?]/g, '')
        .trim()
    ] ?? ''
  )
}
function splitLongSentence(text) {
  const parts = []
  while (text.length > 190) {
    const window = text.slice(0, 191)
    const pause = Array.from(window.matchAll(/[,;:—]\s/g)).at(-1)?.index
    const split = pause >= 80 ? pause + 1 : window.lastIndexOf(' ')
    if (split <= 0) break
    parts.push(text.slice(0, split))
    text = text.slice(split).trimStart()
  }
  return [...parts, text]
}
export function segments(lines, page, section = '') {
  const result = []
  const splitter = new Intl.Segmenter('en', { granularity: 'sentence' })
  for (const line of lines) {
    if (line.heading) section = line.text
    for (const { segment, index } of splitter.segment(line.text)) {
      const parts = splitLongSentence(segment.trim())
      let cursor = index
      for (const part of parts) {
        const text = part.trim()
        const start = line.text.indexOf(text, cursor)
        cursor = start + text.length
        const chunk = { text, page, section }
        if (line.runs) chunk.paragraph = line.runs[0]
        if (line.runs)
          chunk.runs = line.runs.flatMap((run) => {
            const left = Math.max(start, run.start)
            const right = Math.min(cursor, run.start + run.length)
            return right > left
              ? [
                  {
                    ...run,
                    offset: left - run.start,
                    count: right - left,
                    at: left - start,
                  },
                ]
              : []
          })
        result.push(chunk)
      }
    }
  }
  return result
}
export function formatNotes(title, notes, md = false) {
  return (
    (md ? '# ' : '') +
    title +
    '\n\n' +
    notes
      .map(
        (n) =>
          (md ? '## ' : '') +
          'Page ' +
          n.page +
          (n.section ? ' — ' + n.section : '') +
          '\n\n' +
          n.text,
      )
      .join('\n\n') +
    '\n'
  )
}
