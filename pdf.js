import { getDocument, GlobalWorkerOptions, Util } from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { segments } from './core'
GlobalWorkerOptions.workerSrc = worker

function extract(items, viewport) {
  const heights = items.map((i) => i.height).sort((a, b) => a - b)
  const body = heights[Math.floor(heights.length / 2)]
  const paragraphs = []
  for (const item of items) {
    const text = item.str.trim()
    const [a, b, , , x, y] = Util.transform(viewport.transform, item.transform)
    const heading = item.height > body * 1.15 && text.length < 100
    let last = paragraphs.at(-1)
    if (
      !last ||
      heading !== last.heading ||
      Math.abs(last.y - y) > body * 1.8 ||
      (heading && Math.abs(last.y - y) > body * 0.5)
    ) {
      last = { text: '', heading, runs: [] }
      paragraphs.push(last)
    }
    last.y = y
    if (last.text) last.text += ' '
    const previous = last.runs.at(-1)
    const line =
      previous &&
      Math.abs(previous.y - y) < item.height * 0.4 &&
      Math.abs(previous.x + previous.width - x) < item.height * 1.5
        ? previous.line
        : []
    last.runs.push({
      line,
      start: last.text.length,
      length: text.length,
      x,
      y,
      width: item.width,
      height: item.height,
      angle: Math.atan2(b, a),
    })
    last.text += text
  }
  return paragraphs
}

export async function readPDF(bytes, paper, move) {
  const task = getDocument({ data: bytes, isEvalSupported: false })
  const chunks = []
  const drawings = new Map()
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const { page, canvas } = drawings.get(target) || {}
        if (!canvas) continue
        if (!isIntersecting) {
          drawings.get(target).render?.cancel()
          canvas.width = canvas.height = 0
          continue
        }
        const viewport = page.getViewport({
          scale: Math.min(3, 1800 / page.getViewport({ scale: 1 }).width),
        })
        canvas.width = viewport.width
        canvas.height = viewport.height
        const render = page.render({ canvas, viewport })
        drawings.get(target).render = render
        render.promise.catch((e) => {
          if (e.name !== 'RenderingCancelledException') console.error(e)
        })
      }
    },
    { root: paper, rootMargin: '300px' },
  )
  function destroy() {
    observer.disconnect()
    drawings.clear()
    paper.replaceChildren()
    task.destroy()
  }
  try {
    const pdf = await task.promise
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n)
      const viewport = page.getViewport({ scale: 1 })
      const sheet = document.createElement('div')
      sheet.className = 'sheet'
      sheet.style.aspectRatio = viewport.width + '/' + viewport.height
      const canvas = document.createElement('canvas')
      canvas.setAttribute('aria-label', 'PDF page ' + n)
      sheet.append(canvas)
      paper.append(sheet)
      drawings.set(sheet, { page, canvas })
      observer.observe(sheet)
      const content = await page.getTextContent()
      const lines = extract(
        content.items.filter((i) => i.str?.trim()),
        viewport,
      )
      for (const chunk of segments(lines, n, chunks.at(-1)?.section)) {
        const index = chunks.length
        chunk.sheet = sheet
        chunk.location = 'Page ' + n
        for (const run of chunk.runs) {
          const mark = document.createElement('button')
          mark.className = 'mark'
          mark.ariaLabel = chunk.text
          mark.onclick = () => move(index)
          const inset = (run.width * run.offset) / run.length
          Object.assign(mark.style, {
            left:
              ((run.x + inset * Math.cos(run.angle)) / viewport.width) * 100 +
              '%',
            top:
              ((run.y + inset * Math.sin(run.angle)) / viewport.height) * 100 +
              '%',
            width:
              ((run.width * run.count) / run.length / viewport.width) * 100 +
              '%',
            height: ((run.height * 1.24) / viewport.height) * 100 + '%',
            transform: 'rotate(' + run.angle + 'rad) translateY(-79%)',
          })
          sheet.append(mark)
          run.line.push(mark)
          run.mark = mark
        }
        chunks.push(chunk)
      }
    }
    if (!chunks.length)
      throw Error('No readable text found. Choose a PDF with selectable text.')
    return { chunks, destroy }
  } catch (error) {
    destroy()
    throw error
  }
}
