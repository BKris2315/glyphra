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

test('open, preserve encoding, refuse stale overwrite and recover via Save As', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as any
    w.disk = '\ufeff# Title\r\n\r\n:::unknown  \r\n'
    w.writes = 0
    const handle = (key: string) => ({
      getFile: async () => new File([w[key]], key + '.md'),
      createWritable: async () => ({
        async write(data: Uint8Array) {
          if (w.fail) throw Error('Storage full')
          w[key] = new TextDecoder('utf-8', { ignoreBOM: true }).decode(data)
          w.writes++
        },
        async close() {},
        async abort() {},
      }),
    })
    w.showOpenFilePicker = async () => [handle('disk')]
    w.showSaveFilePicker = async () => handle('copy')
  })
  await page.goto('/')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  await button('Open file').click()
  await expect(page.locator('footer')).toContainText('CRLF')
  await page.keyboard.press('End')
  await page.keyboard.type('!')
  await button('Save').click()
  await expect(page.getByRole('status')).toContainText('Saved disk.md')
  expect(await page.evaluate(() => (window as any).disk)).toBe(
    '\ufeff# Title!\r\n\r\n:::unknown  \r\n',
  )
  await page.locator('.cm-content').focus()
  await page.keyboard.type('?')
  await page.evaluate(() => {
    ;(window as any).fail = true
  })
  await button('Save').click()
  await expect(page.getByRole('status')).toContainText('Storage full')
  await expect(page.locator('footer')).toContainText('Unsaved changes')
  await page.evaluate(() => {
    Object.assign(window, { fail: false, disk: 'external edits' })
  })
  await button('Save').click()
  await expect(page.getByRole('status')).toContainText('changed on disk')
  expect(await page.evaluate(() => (window as any).writes)).toBe(1)
  await button('Save As').click()
  await expect(page.getByRole('status')).toContainText('Saved copy.md')
  expect(await page.evaluate(() => (window as any).copy)).toContain('Title!?')
  expect(await page.evaluate(() => (window as any).disk)).toBe('external edits')
})
test('tab navigation restores edits and cancellation keeps a dirty tab', async ({
  page,
}) => {
  await page.goto('/')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  await button('New document').click()
  await page.keyboard.type('draft')
  await page.locator('.tabs').getByText('Welcome.md').click()
  await page.locator('.tabs').getByText('Untitled-1.md').click()
  page.once('dialog', (dialog) => dialog.dismiss())
  await button('Close Untitled-1.md').click()
  await expect(page.locator('.cm-content')).toHaveText('draft')
  await page.keyboard.press('Control+z')
  await expect(page.locator('.cm-content')).toHaveText('')
})
test('focus restores minimalist layout and task updates are undoable', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New document' }).click()
  await page.keyboard.insertText('- [ ] write\n\nnext')
  const task = page.getByRole('checkbox', { name: 'Toggle task' })
  await task.check()
  await page.keyboard.press('F8')
  await page.keyboard.press('F9')
  await expect(page.locator('nav,aside,footer')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('button', { name: 'Workspace', exact: true }),
  ).toBeVisible()
  await expect(page.locator('footer')).toBeVisible()
  await page.getByRole('button', { name: 'Source', exact: true }).click()
  await expect(page.locator('.cm-content')).toContainText('[x]')
  await page.keyboard.press('Control+z')
  await expect(page.locator('.cm-content')).toContainText('[ ]')
})
test('folder navigation and relative links preserve open edits', async ({
  page,
}) => {
  await page.goto('/')
  const pick = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open folder' }).click()
  await (await pick).setFiles('tests/fixtures/library')
  await page.getByText('first.md', { exact: true }).click()
  await expect(page.locator('.cm-content')).toContainText('Second')
  await expect(page.locator('.cm-content')).toBeFocused()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText(' local edit')
  await expect(page.locator('.cm-content')).toContainText('local edit')
  await page.getByRole('button', { name: 'Split', exact: true }).click()
  await expect(page.locator('article img')).toHaveJSProperty('naturalWidth', 1)
  await page.locator('article').getByText('Second').click()
  await expect(page.locator('.cm-content')).toContainText('Destination')
  await page.locator('article').getByText('Back').click()
  await expect(page.locator('.cm-content')).toContainText('local edit')
})
test('browser folder copies offer no creation controls', async ({ page }) => {
  await page.goto('/')
  const pick = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open folder' }).click()
  await (await pick).setFiles('tests/fixtures/library')
  await expect(page.getByText('first.md', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('button', { name: /New (file|folder)/ }),
  ).toHaveCount(0)
})
test.describe('native folder creation', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as any
      const dirs = ['', 'empty', 'notes']
      const files = ['first.md', 'notes/second.md']
      let callback = 0
      w.isTauri = true
      w.calls = []
      w.extend = (more: { dirs?: string[]; files?: string[] }) => {
        dirs.push(...(more.dirs ?? []))
        files.push(...(more.files ?? []))
      }
      w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} }
      w.__TAURI_INTERNALS__ = {
        metadata: {
          currentWindow: { label: 'main' },
          currentWebview: { label: 'main' },
        },
        transformCallback: () => ++callback,
        invoke: async (command: string, args: any) => {
          if (command === 'pick_folder')
            return {
              id: 7,
              name: 'library',
              dirs: [...dirs],
              paths: [...files],
            }
          if (command === 'read_entry') {
            w.read = files[args.index]
            return { id: 1, canOverwrite: true, bytes: [] }
          }
          if (command !== 'create_entry') return 1
          w.calls.push(args)
          const list = args.directory ? dirs : files
          const parent = dirs[args.parent]
          const name = args.name + (args.directory ? '' : '.md')
          const path = parent ? parent + '/' + name : name
          if (list.includes(path)) throw name + ' already exists.'
          return { index: list.push(path) - 1, path }
        },
      }
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'Open folder' }).click()
  })
  test('a note in a new nested folder opens empty and focused', async ({
    page,
  }) => {
    const button = (name: string) =>
      page.getByRole('button', { name, exact: true })
    await page.locator('summary', { hasText: 'empty' }).hover()
    await button('New folder in empty').click()
    await expect(page.getByLabel('Folder name')).toBeFocused()
    await page.keyboard.type('deep')
    await page.keyboard.press('Enter')
    await page.locator('summary', { hasText: 'deep' }).hover()
    await button('New file in empty/deep').click()
    await page.keyboard.type('idea')
    await page.keyboard.press('Enter')
    await expect(page.locator('.tabs')).toContainText('idea.md')
    await expect(page.locator('.cm-content')).toHaveText('')
    await expect(page.locator('.cm-content')).toBeFocused()
    await expect(page.getByTitle('empty/deep/idea.md')).toBeVisible()
    await expect(page.getByLabel('File name')).toHaveCount(0)
    expect(await page.evaluate(() => (window as any).read)).toBe(
      'empty/deep/idea.md',
    )
    // The renderer sends positions and a single name, never a path.
    expect(await page.evaluate(() => (window as any).calls)).toEqual([
      { folder: 7, parent: 1, name: 'deep', directory: true },
      { folder: 7, parent: 3, name: 'idea', directory: false },
    ])
  })
  test('a refusal keeps the typed name and the open document', async ({
    page,
  }) => {
    const button = (name: string) =>
      page.getByRole('button', { name, exact: true })
    await button('New document').click()
    await page.keyboard.type('draft')
    await button('New file').click()
    await page.keyboard.type('first')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('status')).toContainText(
      'first.md already exists.',
    )
    await expect(page.getByLabel('File name')).toHaveValue('first')
    await expect(page.locator('.cm-content')).toHaveText('draft')
    await expect(page.locator('.tabs')).not.toContainText('first.md')
    // The kept name can be corrected and sent again.
    await page.getByLabel('File name').press('End')
    await page.keyboard.type('-2')
    await page.keyboard.press('Enter')
    await expect(page.locator('.tabs')).toContainText('first-2.md')
    await page.locator('.tabs').getByText('Untitled-1.md').click()
    await expect(page.locator('.cm-content')).toHaveText('draft')
  })
  test('Escape and blur cancel creation', async ({ page }) => {
    const button = (name: string) =>
      page.getByRole('button', { name, exact: true })
    for (const [tool, label] of [
      ['New file', 'File name'],
      ['New folder', 'Folder name'],
    ])
      for (const cancel of [
        () => page.keyboard.press('Escape'),
        () => page.locator('.cm-content').click(),
      ]) {
        await button(tool).click()
        await page.keyboard.type('gone')
        await expect(page.getByLabel(label)).toHaveValue('gone')
        await cancel()
        await expect(page.getByLabel(label)).toHaveCount(0)
      }
    await expect(page.locator('.cm-content')).not.toContainText('gone')
    expect(await page.evaluate(() => (window as any).calls)).toEqual([])
  })
  test('a long folder scrolls alone and keeps every menu in place', async ({
    page,
  }) => {
    await page.evaluate(() =>
      (window as any).extend({
        dirs: Array.from({ length: 70 }, (_, i) => 'folder ' + i),
      }),
    )
    const newFile = page.getByRole('button', { name: 'New file', exact: true })
    const body = page.locator('.explorer .group-body')
    const fixed = [
      page.locator('.library-switch'),
      page.locator('.pick-folder'),
      page.getByLabel('Filter notes'),
      page.locator('.explorer .group-head'),
      newFile,
      page.locator('.tags .group-title'),
    ]
    const boxes = () => Promise.all(fixed.map((item) => item.boundingBox()))
    for (const [width, height] of [
      [1120, 780],
      [1000, 420],
    ]) {
      await page.setViewportSize({ width, height })
      // Opening the folder again also starts from the top.
      await page.getByRole('button', { name: 'Open folder' }).click()
      await expect(page.locator('.explorer summary')).toHaveCount(72)
      await body.evaluate((e) => e.scrollTo(0, 0))
      const before = await boxes()
      await body.hover()
      await page.mouse.wheel(0, 100000)
      await expect(page.locator('.explorer .tree-row').last()).toBeInViewport({
        ratio: 0.99,
      })
      expect(await body.evaluate((e) => e.scrollTop)).toBeGreaterThan(0)
      expect(await boxes()).toEqual(before)
      for (const item of fixed)
        await expect(item).toBeInViewport({ ratio: 0.99 })
      expect(before[0]!.height).toBeGreaterThanOrEqual(36)
      expect(
        await page
          .locator('.library')
          .evaluate((e) => e.scrollHeight - e.clientHeight),
      ).toBeLessThanOrEqual(0)
      await newFile.click()
      await expect(page.getByLabel('File name')).toBeFocused()
      await expect(page.getByLabel('File name')).toBeInViewport({ ratio: 0.99 })
      expect(await boxes()).toEqual(before)
      await page.keyboard.press('Escape')
    }
  })
  test('the tree sorts naturally and remembers expanded folders', async ({
    page,
  }) => {
    await page.evaluate(() =>
      (window as any).extend({
        dirs: ['note 10', 'note 2'],
        files: ['note 10.md', 'note 2.md', 'note 2/inner.md'],
      }),
    )
    await page.getByRole('button', { name: 'Open folder' }).click()
    const numbered = page.locator('.explorer .tree-row', {
      hasText: /^note \d/,
    })
    await expect(numbered).toHaveText([
      'note 2',
      'note 10',
      'note 2.md',
      'note 10.md',
    ])
    const notes = page.locator('summary[title="notes"]')
    const second = page.getByTitle('notes/second.md')
    const inner = page.getByTitle('note 2/inner.md')
    for (const toggle of [() => notes.click(), () => notes.press('Enter')]) {
      await expect(second).toHaveCount(0)
      await toggle()
      await expect(second).toBeVisible()
      await toggle()
    }
    await expect(second).toHaveCount(0)
    await notes.click()
    // A filter shows every match without changing what was expanded.
    await page.getByLabel('Filter notes').fill('inner')
    await expect(inner).toBeVisible()
    await expect(second).toHaveCount(0)
    await page.getByLabel('Filter notes').fill('')
    await expect(second).toBeVisible()
    await expect(inner).toHaveCount(0)
    const title = page.locator('.explorer .group-title')
    await title.click()
    await expect(page.locator('.explorer .tree-row')).toHaveCount(0)
    await page.getByRole('button', { name: 'New file', exact: true }).click()
    await expect(title).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByLabel('File name')).toBeFocused()
  })
})
test('offline math, live code and isolated diagrams', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (req) => {
    if (req.url().startsWith('https://')) requests.push(req.url())
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'New document' }).click()
  await page.keyboard.insertText(
    '---\ntags: [math]\n---\n$E=mc^2$\n\n```js\nconst x=1\n```\n\n![remote](https://example.org/a.png)\n\n```mermaid\ngraph LR\n A --> B\n```\n',
  )
  await expect(page.locator('.cm-content .hljs-keyword')).toHaveText('const')
  await page.getByRole('button', { name: 'Split', exact: true }).click()
  await expect(page.locator('article .katex')).toBeVisible()
  await expect(
    page.frameLocator('article iframe').locator('svg').first(),
  ).toBeVisible()
  expect(requests).toEqual([])
})

test('templates, tags, properties and session history open independent drafts', async ({
  page,
}) => {
  await page.goto('/')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  await button('Templates').click()
  await button('Project plan').click()
  await button('+ Add property').click()
  await page.getByLabel('Property name').fill('tags')
  await page.getByLabel('Property value').fill('goals')
  await button('Add').click()
  await expect(page.locator('.library')).toContainText('goals')
  await page.getByLabel('Version label').fill('First pass')
  await button('Save version').click()
  await button('Source').click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('later changes')
  await page.getByText('First pass', { exact: true }).click()
  await expect(page.locator('.cm-content')).not.toContainText('later changes')
  await expect(page.locator('.cm-content')).toContainText('tags: "goals"')
  await page
    .locator('.tabs')
    .getByText('Project plan.md', { exact: true })
    .click()
  await expect(page.locator('.cm-content')).toContainText('later changes')
})

test('preferences, key mapping and searchable emoji survive layout changes', async ({
  page,
}) => {
  await page.goto('/')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  await button('Preferences').click()
  await button('Ocean').click()
  await button('dark').click()
  await button('Editor').click()
  await page.getByLabel('Line numbers').check()
  await button('Shortcuts').click()
  await button('Map Switch layout').click()
  await page.keyboard.press('F9')
  await expect(page.getByRole('alert')).toContainText('assigned')
  await page.keyboard.press('F7')
  await button('Close dialog').click()
  await page.reload()
  await expect(page.locator('main')).toHaveAttribute('data-palette', 'Ocean')
  await expect(page.locator('main')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.cm-lineNumbers')).toBeVisible()
  await page.keyboard.press('F7')
  await expect(page.locator('main')).toHaveClass(/minimal/)
  await button('New document').click()
  await page.keyboard.type('Hi ')
  await button('Insert emoji').click()
  await page.getByLabel('Search emoji').fill('rocket')
  await button('rocket').click()
  await expect(page.locator('.cm-content')).toContainText('Hi 🚀')
  await page.keyboard.press('Control+z')
  await expect(page.locator('.cm-content')).not.toContainText('🚀')
})
test('opt-in autosave skips drafts and stops at external changes', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as any
    w.disk = 'original'
    w.writes = 0
    w.showOpenFilePicker = async () => [
      {
        getFile: async () => new File([w.disk], 'auto.md'),
        createWritable: async () => ({
          async write(data: Uint8Array) {
            w.disk = new TextDecoder().decode(data)
            w.writes++
          },
          async close() {},
          async abort() {},
        }),
      },
    ]
    w.showSaveFilePicker = async () => {
      w.writes += 100
      throw Error('Unexpected picker')
    }
  })
  await page.goto('/')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  await button('Preferences').click()
  await button('Editor').click()
  await page.getByLabel('Autosave').selectOption('2')
  await button('Close dialog').click()
  await button('Open file').click()
  await expect(page.locator('.cm-content')).toHaveText('original')
  await page.keyboard.press('End')
  await page.keyboard.type('!')
  await button('New document').click()
  await page.keyboard.type('unsaved draft')
  await expect
    .poll(() => page.evaluate(() => (window as any).disk))
    .toBe('original!')
  await page.locator('.tabs').getByText('auto.md').click()
  await page.evaluate(() => {
    ;(window as any).disk = 'external'
  })
  await page.locator('.cm-content').focus()
  await page.keyboard.type('?')
  await expect(page.getByRole('status')).toContainText('Autosave paused')
  expect(await page.evaluate(() => (window as any).writes)).toBe(1)
  expect(await page.evaluate(() => (window as any).disk)).toBe('external')
})
test('export downloads unsaved Markdown and leaves the draft dirty', async ({
  page,
}) => {
  await page.goto('/')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true })
  await button('New document').click()
  await page.keyboard.insertText('# Local 🚀\n')
  await button('Export').click()
  await page.getByRole('button', { name: 'Markdown .md', exact: true }).click()
  const download = page.waitForEvent('download')
  await button('Export copy').click()
  const file = await download
  expect(file.suggestedFilename()).toBe('Untitled-1.md')
  const fs = await import('node:fs/promises')
  expect(await fs.readFile(await file.path(), 'utf8')).toBe('# Local 🚀\n')
  await expect(page.locator('footer')).toContainText('Unsaved changes')
})
test('print uses a standalone rendered copy and leaves editor source untouched', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.print = () => {
      document.body.dataset.printed = 'yes'
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'New document' }).click()
  await page.keyboard.insertText('# Heading\n\n**bold**')
  await page.keyboard.press('Control+p')
  await expect(page.locator('body')).toHaveAttribute('data-printed', 'yes')
  await expect(page.locator('#print-draft h1')).toHaveText('Heading')
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(page.locator('#print-draft')).toHaveCount(0)
  await page.getByRole('button', { name: 'Source', exact: true }).click()
  await expect(page.locator('.cm-content')).toContainText('**bold**')
})
