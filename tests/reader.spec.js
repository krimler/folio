import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () =>
          ['en-GB', 'en-IN', 'en-US', 'en-AU', 'en-CA', 'en-US'].map(
            (lang, i) => ({ lang, localService: true, name: 'Local ' + i }),
          ),
        speak: (u) => (window.spoken = u),
        cancel: () => (window.spoken = null),
      },
    })
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text
      }
    }
    window.SpeechRecognition = class {
      start() {
        window.say = (text) =>
          this.onresult({
            resultIndex: 0,
            results: [{ isFinal: true, 0: { transcript: text } }],
          })
      }
      abort() {
        window.say = null
      }
    }
  })
  await page.goto('/')
  await page.locator('#voice').click()
  await page.getByRole('button', { name: /Device voice/ }).click()
})
test('real file, narration, consent, dictation, keep, delete and export', async ({
  page,
}) => {
  const click = (id) => page.locator('#' + id).click()
  const say = (text) => page.evaluate((t) => window.say(t), text)
  await page.locator('#file').setInputFiles('public/sample.pdf')
  await click('more')
  await page.locator('#speed').selectOption('1.5')
  await click('more')
  await click('play')
  expect(await page.evaluate(() => [spoken.voice.lang, spoken.rate])).toEqual([
    'en-GB',
    1.5,
  ])
  await click('note')
  await page.getByText('Allow speech').click()
  await say('Review the packet header.')
  await expect(page.locator('textarea')).toHaveValue(
    'Review the packet header.',
  )
  await say('Done.')
  await expect(page.getByLabel('Pause', { exact: true })).toBeVisible()
  await click('listen')
  await say('Skip this section')
  await expect(page.locator('#page')).toHaveText('Page 2')
  await say('Finish reading')
  await say('No, keep it.')
  await expect(page.locator('#reader')).toBeVisible()
  await click('finish')
  await say('Yes, delete it.')
  await expect(page.locator('#paper')).toBeEmpty()
  await expect(page.locator('#entries')).toContainText(
    'Review the packet header.',
  )
  await click('export')
  const download = page.waitForEvent('download')
  await page.getByText('Markdown').click()
  expect(await readFile(await (await download).path(), 'utf8')).toContain(
    '## Page 1 — The Journey of a Packet',
  )
})
test('natural ending asks first and permits replay', async ({ page }) => {
  await page.locator('#sample').click()
  await expect(page.locator('#seek')).toBeVisible()
  await page.locator('#seek').press('End')
  await page.locator('#play').click()
  await page.evaluate(() => spoken.onend())
  await expect(page.locator('dialog')).toBeVisible()
  await page.getByText('Read again', { exact: true }).click()
  await expect(page.locator('#page')).toHaveText('Page 1')
})
test('bad file recovers and keyboard notes work without consent', async ({
  page,
}) => {
  await page.locator('#file').setInputFiles({
    name: 'bad.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('bad'),
  })
  await expect(page.locator('#status')).toContainText('Unable')
  await page.locator('#sample').click()
  await page.locator('#note').click()
  await page.getByText('Use keyboard').click()
  await page.locator('textarea').fill('Check the address.')
  await page.getByText('Save note').click()
  await expect(page.locator('#entries')).toContainText('Check the address.')
})
test('on-device commands resume reading and print only notes', async ({
  page,
}, testInfo) => {
  await page.evaluate(() => {
    SpeechRecognition.available = async () => 'available'
  })
  await page.locator('#sample').click()
  await page.locator('#play').click()
  await page.locator('#listen').click()
  await page.evaluate(() => say('Take a note'))
  await expect(page.locator('textarea')).toBeVisible()
  await page.evaluate(() => {
    say('Remember this detail.')
    say('Done')
  })
  await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Pause')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('#reader')).toBeHidden()
  await expect(page.locator('#entries')).toContainText('Remember this detail.')
  await page.pdf({ path: testInfo.outputPath('notes.pdf') })
})
test('original page and spoken line track clicks, boundaries and page turns', async ({
  page,
}, info) => {
  await page.locator('#sample').click()
  const active = page.locator('.sheet.active')
  await expect(active.locator('canvas')).toHaveAttribute(
    'aria-label',
    'PDF page 1',
  )
  await expect(active).toHaveCSS('outline-style', 'solid')
  await expect
    .poll(() => active.locator('canvas').evaluate((c) => c.width))
    .toBeGreaterThan(500)
  await page.locator('#next').click()
  const mark = active.locator('.current').first()
  const start = await mark.boundingBox()
  await page.locator('#play').click()
  await page.evaluate(() => spoken.onboundary({ charIndex: 78 }))
  expect((await mark.boundingBox()).y).toBeGreaterThan(start.y)
  await page.screenshot({ path: info.outputPath('page.png') })
  await page.locator('.sheet').last().locator('.mark').first().click()
  await expect(active.locator('canvas')).toHaveAttribute(
    'aria-label',
    'PDF page 2',
  )
  await expect(page.locator('#page')).toHaveText('Page 2')
})
test('paper fills desktop and mobile without controls covering it', async ({
  page,
}, info) => {
  await page.locator('#sample').click()
  await expect(page.locator('.sheet.active')).toBeVisible()
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    const paper = await page.locator('#paper').boundingBox()
    expect(paper.height).toBeGreaterThan(height * 0.9)
    expect(
      (await page.locator('.sheet.active').boundingBox()).width,
    ).toBeGreaterThan(width * 0.94)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width)
    await expect(page.locator('#settings')).toBeHidden()
    await page.screenshot({
      path: info.outputPath('reading-' + width + '.png'),
    })
    await page.locator('#more').click()
    await expect(page.locator('#settings')).toBeVisible()
    await page.keyboard.press('Escape')
  }
})
