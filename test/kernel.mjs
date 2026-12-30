import assert from 'node:assert/strict'
import { waitFor } from './lib/cdp.mjs'
import { startHarness } from './lib/harness.mjs'

const harness = await startHarness({ groups: 2, nodes: 2 })
try {
  for (const width of [375, 1280]) {
    for (const enabled of [false, true]) {
      harness.mock.kernel = enabled
      const page = await harness.openProxiesPage({ viewport: { width } })
      await page.evaluate("location.hash = '#/connections'")
      assert.ok(await waitFor(() => page.evaluate("location.hash.includes('connections')")))
      const button =
        "[...document.querySelectorAll('button')].find(b=>b.innerText.includes('Kernel connections'))"
      if (enabled) {
        assert.ok(await waitFor(() => page.evaluate('!!' + button)))
        await page.evaluate(button + '.click()')
        const selector = width < 768 ? 'article' : 'table'
        assert.ok(
          await waitFor(() =>
            page.evaluate(
              `[...document.querySelectorAll('${selector}')].some(el=>el.offsetWidth && el.innerText.includes('709257') && el.innerText.includes('203.0.113.3') && el.scrollWidth<=el.clientWidth)`,
            ),
          ),
        )
      } else {
        assert.equal(await page.evaluate('!!' + button), false)
      }
      await page.close()
    }
  }
} finally {
  await harness.close()
}
