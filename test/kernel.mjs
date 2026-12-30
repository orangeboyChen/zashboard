import assert from 'node:assert/strict'
import { waitFor } from './lib/cdp.mjs'
import { startHarness } from './lib/harness.mjs'

const harness = await startHarness({ groups: 2, nodes: 2 })
try {
  for (const width of [375, 1280]) {
    for (const secret of [undefined, '', 'fixture']) {
      harness.mock.kernelSecret = secret
      const page = await harness.openProxiesPage({
        viewport: { width },
        settings: { 'config/split-overview-page': 'true' },
      })
      await page.evaluate("location.hash = '#/connections'")
      assert.notEqual(
        null,
        await waitFor(() => page.evaluate("location.hash.includes('connections')")),
      )
      const button =
        "[...document.querySelectorAll('button')].find(b=>b.hasAttribute('data-kernel-tab'))"
      if (secret !== undefined) {
        assert.notEqual(null, await waitFor(() => page.evaluate('!!' + button)))
        const clickTab = async (index) => {
          let point
          await waitFor(
            async () =>
              (point = await page.evaluate(`(() => {
            const b=document.querySelector('[data-kernel-tab]').parentElement.children[${index}]
            if(!b)return false
            const r=b.getBoundingClientRect()
            const x=r.x+r.width/2,y=r.y+r.height/2
            return b.contains(document.elementFromPoint(x,y)) && JSON.stringify({x,y})
          })()`)),
          )
          assert.ok(point)
          const { x, y } = JSON.parse(point)
          await page.click(x, y)
        }
        await page.evaluate('document.fonts.ready.then(()=>true)')
        await new Promise((resolve) => setTimeout(resolve, 500))
        await clickTab(1)
        const selector = width < 768 ? 'article' : 'table'
        assert.notEqual(
          null,
          await waitFor(() =>
            page.evaluate(
              `[...document.querySelectorAll('${selector}')].some(el=>el.offsetWidth && !el.innerText.includes('ESTABLISHED') && el.innerText.includes('1602') && el.innerText.includes('203.0.113.3') && el.scrollWidth<=el.clientWidth)`,
            ),
          ),
        )
        if (width === 375)
          assert.equal(await page.evaluate("document.querySelectorAll('.tab-bar-item').length"), 6)
        await clickTab(0)
        assert.notEqual(
          null,
          await waitFor(() => page.evaluate("!document.body.innerText.includes('203.0.113.3')")),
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
