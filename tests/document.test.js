import { test } from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, strToU8 } from 'fflate'
import { unpack } from '../archive.js'
import { markdown } from '../document.js'

test('Markdown reads labels, headings and list items without destinations', async () => {
  const blocks = await markdown(
    '# Title\n\n- Read **this** [link](https://example.org)\n- Next',
  )
  assert.equal(blocks[0].heading, true)
  assert.deepEqual(
    blocks.map((b) => b.text),
    ['Title', 'Read this link', 'Next'],
  )
})

test('archive skips executable content and rejects excessive declared sizes', () => {
  const zip = zipSync(
    { 'book.xhtml': strToU8('text'), 'macro.bin': strToU8('unused') },
    { level: 0 },
  )
  assert.deepEqual(Object.keys(unpack(zip)), ['book.xhtml'])
  const header = Buffer.from(zip).indexOf('PK\x01\x02')
  new DataView(zip.buffer, zip.byteOffset).setUint32(
    header + 24,
    150000000,
    true,
  )
  assert.throws(() => unpack(zip), /too large/)
})
