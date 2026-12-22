import { test, expect } from '@playwright/test'
test('every layout and mode keeps selection, text and history', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  const editor = page.locator('.cm-content')
  await expect(editor).toContainText('Welcome to Glyphra')
  await button('New document').click()
  await page.keyboard.type('abc')
  await page.keyboard.press('ArrowLeft')
  for (const layout of ['Minimalist', 'Workspace']) {
    await button(layout).click()
    for (const mode of ['Source', 'Split', 'Live']) {
      await button(mode).click()
      await expect(editor).toHaveText('abc')
      if (mode === 'Split')
        await expect(page.locator('article')).toHaveText('abc')
    }
  }
  await page.keyboard.type('X')
  await expect(editor).toHaveText('abXc')
  await page.keyboard.press('Control+z')
  await expect(editor).toHaveText('abc')
  expect(errors).toEqual([])
})
test('mobile layout keeps editor and mode controls accessible', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Split', exact: true }).click()
  await expect(page.locator('article h1')).toHaveText('Welcome to Glyphra')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
})
