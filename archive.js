import { unzipSync, strFromU8 } from 'fflate'

const all = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag))
const first = (node, tag) => node?.getElementsByTagNameNS('*', tag)[0]
const attr = (node, name) => node?.getAttribute(name)
const textOf = (p) =>
  all(p, '*')
    .map((node) => {
      if (node.localName === 't') return node.textContent
      return ['br', 'tab'].includes(node.localName) ? ' ' : ''
    })
    .join('')

export function unpack(bytes) {
  let total = 0
  return unzipSync(new Uint8Array(bytes), {
    filter(file) {
      if (!/\.(xml|rels|opf|x?html?|png|jpe?g|gif|webp)$/i.test(file.name))
        return false
      total += file.originalSize
      if (total > 128 * 1024 * 1024) throw Error('Archive too large')
      return true
    },
  })
}

export function readArchive(bytes, type, start, add, urls) {
  const files = unpack(bytes)
  function xml(path) {
    const doc = new DOMParser().parseFromString(
      strFromU8(files[path]),
      'application/xml',
    )
    if (first(doc, 'parsererror')) throw Error('Invalid document')
    return doc
  }
  function resolve(path, href) {
    const url = new URL(href, 'https://local.invalid/' + path)
    if (url.origin === 'https://local.invalid')
      return decodeURIComponent(url.pathname.slice(1))
  }
  function links(path) {
    const rels = path.replace(/([^/]+)$/, '_rels/$1.rels')
    if (!files[rels]) return new Map()
    return new Map(
      all(xml(rels), 'Relationship').map((r) => [
        attr(r, 'Id'),
        resolve(path, attr(r, 'Target')),
      ]),
    )
  }
  function image(parent, path) {
    if (!files[path] || !/\.(png|jpe?g|gif|webp)$/i.test(path)) return
    const img = new Image()
    img.src = URL.createObjectURL(new Blob([files[path]]))
    urls.push(img.src)
    parent.append(img)
  }
  if (type === 'docx') {
    const path = 'word/document.xml',
      media = links(path)
    let sheet = start()
    for (const p of all(xml(path), 'p')) {
      if (
        first(p, 'pageBreakBefore') ||
        all(p, 'br').some((b) => attr(b, 'w:type') === 'page')
      )
        sheet = start()
      const style = attr(first(p, 'pStyle'), 'w:val')
      add({ text: textOf(p), heading: /^(title|heading)/i.test(style) })
      for (const pic of all(p, 'blip'))
        image(sheet, media.get(attr(pic, 'r:embed')))
    }
    return
  }
  if (type === 'epub') {
    const path = attr(
      first(xml('META-INF/container.xml'), 'rootfile'),
      'full-path',
    )
    const book = xml(path)
    const manifest = new Map(
      all(book, 'item').map((i) => [
        attr(i, 'id'),
        resolve(path, attr(i, 'href')),
      ]),
    )
    for (const ref of all(book, 'itemref')) {
      if (attr(ref, 'linear') === 'no') continue
      const chapter = manifest.get(attr(ref, 'idref'))
      const body = first(xml(chapter), 'body')
      const sheet = start()
      function visit(node) {
        let text = ''
        function flush() {
          add({ text, heading: /^h[1-6]$/.test(node.localName) })
          text = ''
        }
        for (const child of node.childNodes) {
          const tag = child.localName
          if (['script', 'style', 'noscript'].includes(tag)) continue
          if (tag === 'img') {
            flush()
            image(sheet, resolve(chapter, attr(child, 'src')))
          } else if (
            /^(h[1-6]|p|div|section|article|blockquote|ul|ol|li|table|tr|td|th|tbody|figure|figcaption|pre|aside|header|footer|main|nav|dl|dt|dd)$/.test(
              tag,
            )
          ) {
            flush()
            visit(child)
          } else text += tag === 'br' ? ' ' : child.textContent
        }
        flush()
      }
      if (body) visit(body)
    }
    return
  }
  const path = 'ppt/presentation.xml',
    deck = xml(path),
    slides = links(path)
  const size = first(deck, 'sldSz')
  const width = +attr(size, 'cx') || 12192000,
    height = +attr(size, 'cy') || 6858000
  for (const id of all(deck, 'sldId')) {
    const slide = slides.get(attr(id, 'r:id')),
      media = links(slide)
    const sheet = start()
    sheet.classList.add('slide')
    sheet.style.aspectRatio = width + '/' + height
    const layout = [...media.values()].find((v) =>
      v?.includes('/slideLayouts/'),
    )
    const templates = files[layout] ? all(xml(layout), 'sp') : []
    for (const shape of all(xml(slide), '*').filter((n) =>
      ['sp', 'pic', 'graphicFrame'].includes(n.localName),
    )) {
      const ph = first(shape, 'ph')
      const title = /^(ctrTitle|title)$/.test(attr(ph, 'type'))
      const template =
        ph &&
        templates.find(
          (s) =>
            first(s, 'ph') && attr(first(s, 'ph'), 'idx') === attr(ph, 'idx'),
        )
      const transform = first(shape, 'xfrm') || first(template, 'xfrm')
      const off = first(transform, 'off'),
        ext = first(transform, 'ext')
      const box = document.createElement('div')
      sheet.append(box)
      if (off && ext)
        Object.assign(box.style, {
          position: 'absolute',
          left: (100 * attr(off, 'x')) / width + '%',
          top: (100 * attr(off, 'y')) / height + '%',
          width: (100 * attr(ext, 'cx')) / width + '%',
          height: (100 * attr(ext, 'cy')) / height + '%',
        })
      for (const p of all(shape, 'p'))
        add({ text: textOf(p), heading: title }, box)
      const size = +attr(first(shape, 'rPr'), 'sz')
      if (!title && size)
        box.style.setProperty(
          '--size',
          Math.min(4, Math.max(1.2, (size * 12700) / width)) + 'cqw',
        )
      image(box, media.get(attr(first(shape, 'blip'), 'r:embed')))
    }
  }
}
