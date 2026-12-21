import { segments } from './core.js'

export async function markdown(text) {
  const { lexer } = await import('marked')
  const plain = (tokens) =>
    tokens
      .map((t) =>
        t.tokens ? plain(t.tokens) : t.type === 'br' ? ' ' : t.text || '',
      )
      .join('')
  function blocks(tokens) {
    return tokens.flatMap((t) => {
      if (t.items) return t.items.flatMap((item) => blocks(item.tokens))
      if (t.type === 'blockquote') return blocks(t.tokens)
      if (t.type === 'table')
        return [t.header, ...t.rows].map((row) => ({
          text: row.map((cell) => plain(cell.tokens)).join(' · '),
        }))
      if (['space', 'hr', 'html'].includes(t.type)) return []
      return [
        {
          text: t.tokens ? plain(t.tokens) : t.text,
          heading: t.type === 'heading',
        },
      ]
    })
  }
  return blocks(lexer(text))
}

export async function readDocument(bytes, paper, move, type) {
  const chunks = [],
    urls = []
  const destroy = () => {
    urls.forEach((url) => URL.revokeObjectURL(url))
    paper.replaceChildren()
  }
  const unit = { pptx: 'Slide', epub: 'Chapter' }[type]
  let sheet,
    page = 0,
    paragraph = 0,
    section = ''
  function start() {
    sheet = document.createElement('div')
    sheet.className = 'sheet prose'
    paper.append(sheet)
    page++
    if (unit) section = ''
    return sheet
  }
  function add({ text, heading }, parent = sheet) {
    text = text?.trim()
    if (!text) return
    paragraph++
    const block = document.createElement(heading ? 'h2' : 'p')
    parent.append(block)
    if (heading) section = text
    for (const chunk of segments(
      [{ text }],
      unit ? page : paragraph,
      section,
    )) {
      const mark = document.createElement('span')
      mark.textContent = chunk.text
      const index = chunks.length
      mark.onclick = () => move(index)
      block.append(mark, ' ')
      chunk.location = unit ? unit + ' ' + page : 'Paragraph ' + paragraph
      chunk.sheet = sheet
      chunk.paragraph = block
      chunk.runs = [{ mark, at: 0, line: [mark] }]
      chunks.push(chunk)
    }
  }
  try {
    if (['txt', 'md', 'markdown'].includes(type)) {
      start()
      const text = new TextDecoder().decode(bytes)
      const lines =
        type === 'txt'
          ? text.split(/\r?\n/).map((text) => ({ text }))
          : await markdown(text)
      for (const line of lines) add(line)
    } else if (['docx', 'pptx', 'epub'].includes(type)) {
      const { readArchive } = await import('./archive')
      readArchive(bytes, type, start, add, urls)
    }
    if (!chunks.length)
      throw Error(
        'No readable text found. Choose a document with selectable text.',
      )
    return { chunks, destroy }
  } catch (error) {
    destroy()
    throw error
  }
}
