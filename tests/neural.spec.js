import { localVoices, localPath } from '../local-voices.js'
import { test, expect } from '@playwright/test'
test('local neural voice produces playable audio without external requests', async ({
  page,
}) => {
  test.setTimeout(90000)
  const external = []
  page.on('request', (r) => {
    if (
      /^https?:/.test(r.url()) &&
      !r.url().startsWith('http://localhost:4174/')
    )
      external.push(r.url())
  })
  await page.addInitScript(() => {
    const original = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      window.player = this
      if (this.src.startsWith('blob:')) {
        this.addEventListener(
          'ended',
          () => (window.endedAt = performance.now()),
          { once: true },
        )
        this.onplaying = () => {
          if (window.endedAt) window.gap = performance.now() - window.endedAt
        }
      }
      return original.call(this)
    }
  })
  await page.goto('/')
  await page.locator('#preview').click()
  await expect
    .poll(() => page.evaluate(() => window.player?.currentTime || 0), {
      timeout: 60000,
    })
    .toBeGreaterThan(0)
  expect(await page.evaluate(() => player.duration)).toBeGreaterThan(1)
  expect(await page.evaluate(() => player.src)).toMatch(/af_heart\.wav$/)
  await page.locator('#sample').click()
  await page.locator('#play').click()
  await expect(page.locator('#seek')).toHaveValue('1', { timeout: 45000 })
  await expect(page.locator('.current').first()).toHaveAccessibleName(
    /When you open/,
  )
  await expect
    .poll(() => page.evaluate(() => window.gap), { timeout: 45000 })
    .toBeGreaterThanOrEqual(0)
  await page.locator('#play').click()
  expect(external).toEqual([])
})
test('all six voice comparisons play locally without changing selection', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      this.onplaying = () => (window.playingClip = this.src)
      return play.call(this)
    }
  })
  await page.goto('/')
  await page.locator('#voice').click()
  const clips = page.locator('.row:not(.lab-voice) > .audition')
  await expect(clips).toHaveCount(6)
  const sources = new Set()
  for (const clip of await clips.all()) {
    const request = page.waitForResponse((r) => r.url().endsWith('.wav'))
    await clip.click()
    const response = await request
    expect(response.ok()).toBe(true)
    await expect
      .poll(() => page.evaluate(() => window.playingClip))
      .toBe(response.url())
    sources.add(response.url())
  }
  expect(sources.size).toBe(6)
  await page.locator('#close').click()
  await expect(page.locator('#persona')).toHaveText('The Visionary')
})
test('voice slider recalls choices and works inside the reader', async ({
  page,
}) => {
  await page.goto('/')
  const slider = page.getByRole('slider', { name: 'Narrator group' })
  await expect(slider).toHaveValue('1')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Women')
  await expect(page.locator('[data-group="1"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('#persona')).toHaveText('The Visionary')
  await page.locator('#voice').click()
  await page.getByRole('button', { name: /^The Professor/ }).click()
  await page.getByRole('button', { name: 'Men', exact: true }).click()
  await expect(page.locator('#persona')).toHaveText('The Pioneer')
  await page.locator('#sample').click()
  await page.locator('#more').click()
  await page.getByRole('button', { name: 'Women', exact: true }).click()
  await expect(page.locator('#persona')).toHaveText('The Professor')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Women')
})
test('optional Architect C speaks PDF text on this Mac', async ({
  page,
  request,
}) => {
  const local = await request.head('/__narrators')
  test.skip(
    !local.headers()['x-folio-voices']?.split(',').includes('Architect'),
    'Requires the local voice lab',
  )
  test.setTimeout(90000)
  await page.goto('/')
  await page.locator('#voice').click()
  await page.getByRole('button', { name: /^Architect C/ }).click()
  await expect(page.locator('#persona')).toHaveText('Architect C')
  await page.locator('#sample').click()
  const response = page.waitForResponse(
    (r) => r.url().endsWith('/__narrators/Architect'),
    { timeout: 60000 },
  )
  await page.locator('#play').click()
  const wav = await response
  expect(wav.request().postData()).toBe('The Journey of a Packet')
  expect((await wav.body()).subarray(0, 4).toString()).toBe('RIFF')
  await expect(page.locator('#seek')).toHaveValue('1', { timeout: 30000 })
  await page.locator('#finish').click()
  await page.getByText('Remove file', { exact: true }).click()
  await expect(page.locator('#paper')).toBeEmpty()
})
test('Voice Lab narrators preserve position and synthesize fresh text', async ({
  page,
  request,
}) => {
  test.setTimeout(120000)
  const headers = (await request.head('/__narrators')).headers()
  test.skip(!headers['x-folio-voices'], 'Voice Lab is optional')
  await page.goto('/')
  await page.locator('#sample').click()
  await page.locator('#next').click()
  const clips = new Set()
  for (const voice of localVoices) {
    if (!(await page.locator('#voice').isVisible()))
      await page.locator('#more').click()
    await page.locator('#voice').click()
    const selected = page.locator('.lab-voice').filter({ hasText: voice.name })
    await selected.locator('.audition').click()
    await selected.locator('button').first().click()
    await expect(page.locator('#persona')).toHaveText(voice.name)
    await expect(page.locator('#seek')).toHaveValue('1')
    const audio = await request.post(localPath(voice.voice), {
      headers: {
        Origin: 'http://localhost:4174',
        'Content-Type': 'text/plain',
      },
      data: 'The response rarely travels in one piece. Instead, the information is split into smaller units called packets.',
    })
    expect(audio.status()).toBe(200)
    const data = await audio.body()
    expect(data.length).toBeGreaterThan(48000)
    clips.add(data.toString('base64'))
  }
  expect(clips.size).toBe(6)
  expect((await request.get('/__narrators/unknown')).status()).toBe(404)
})
