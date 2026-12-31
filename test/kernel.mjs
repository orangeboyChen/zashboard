import assert from 'node:assert/strict'
import { waitFor } from './lib/cdp.mjs'
import { startHarness } from './lib/harness.mjs'

const harness = await startHarness({ groups: 2, nodes: 2 })
const countFlows = (page) => page.evaluate("document.querySelectorAll('[data-kernel-flow]').length")
const expectCount = async (page, count) =>
  assert.notEqual(null, await waitFor(async () => (await countFlows(page)) === count))

const untilValue = async (probe) => {
  let result
  const elapsed = await waitFor(async () => (result = await probe()))
  return elapsed === null ? null : result
}

const clickVisible = async (page, selector) => {
  const point = await untilValue(() =>
    page.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)})
      if (!el) return false
      const r = el.getBoundingClientRect()
      const x = r.x + r.width / 2, y = r.y + r.height / 2
      return el.contains(document.elementFromPoint(x, y)) && JSON.stringify({x,y})
    })()`),
  )
  assert.ok(point, selector)
  const { x, y } = JSON.parse(point)
  await page.click(x, y)
}

const selectOption = async (page, filter, optionLabel) => {
  const selector = `[data-kernel-filter="${filter}"]`
  await clickVisible(page, selector)
  const option = await untilValue(() =>
    page.evaluate(`(() => {
      const trigger = document.querySelector(${JSON.stringify(selector)})
      const menu = document.getElementById(trigger.getAttribute('aria-controls'))
      const option = [...(menu?.querySelectorAll('[role="option"]') || [])]
        .find(el => el.innerText.trim() === ${JSON.stringify(optionLabel)})
      if (!option) return false
      const r = option.getBoundingClientRect()
      return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2})
    })()`),
  )
  assert.ok(option, optionLabel)
  const { x, y } = JSON.parse(option)
  await page.click(x, y)
}

const search = async (page, value) => {
  await page.evaluate(`(() => {
    const input = document.querySelector('[data-kernel-search] input')
    input.value = ${JSON.stringify(value)}
    input.dispatchEvent(new Event('input', {bubbles:true}))
  })()`)
}

try {
  for (const { width, tableSize, mode, theme, secret } of [
    { width: 375, secret: undefined },
    { width: 375, secret: '' },
    { width: 375, secret: 'fixture', theme: 'dark' },
    { width: 375, secret: 'fixture', mode: 'table', tableSize: 'small' },
    { width: 1280, secret: undefined },
    { width: 1280, secret: '' },
    { width: 1280, secret: 'fixture', theme: 'dark', tableSize: 'small' },
  ]) {
    harness.mock.kernelSecret = secret
    const page = await harness.openProxiesPage({
      viewport: { width },
      settings: {
        'config/split-overview-page': 'true',
        'config/connection-display-style': mode || 'auto',
        'config/connection-table-size': tableSize || 'large',
        'config/auto-theme': 'false',
        'config/default-theme': theme || 'light',
        'config/language': 'en-US',
        'config/source-ip-label-list': JSON.stringify([
          { key: '192.168.0.2', label: 'Fixture device', id: 'fixture' },
        ]),
        'config/resolve-client-hostname': 'true',
        'cache/reverse-dns-hostnames': JSON.stringify({
          ['perf\u000010.0.0.3']: { name: 'fixture.example', ts: Date.now() },
          ['perf\u000010.0.0.7']: { name: 'expired.example', ts: Date.now() - 46 * 60 * 1000 },
        }),
      },
    })
    await page.evaluate("location.hash = '#/connections'")
    assert.notEqual(
      null,
      await waitFor(() => page.evaluate("location.hash.includes('connections')")),
    )
    const button = "document.querySelector('[data-kernel-tab]')"
    if (secret !== undefined) {
      assert.notEqual(null, await waitFor(() => page.evaluate('!!' + button)))
      const tableMode = width === 1280 || mode === 'table'
      const proxyMetrics = tableMode
        ? await untilValue(() =>
            page.evaluate(`(() => {
              const row = document.querySelector('.table-row-stripe')
              const cell = row?.querySelector('td')
              return cell && JSON.stringify({
                color: getComputedStyle(row).backgroundColor,
                font: getComputedStyle(cell).fontSize,
                height: row.getBoundingClientRect().height,
                headFont: getComputedStyle(row.closest('table').querySelector('th')).fontSize
              })
            })()`),
          )
        : null
      if (tableMode) assert.ok(proxyMetrics)
      await page.evaluate('document.fonts.ready.then(()=>true)')
      await clickVisible(page, '[data-kernel-tab]')
      await expectCount(page, 6)
      assert.equal(
        await page.evaluate("document.body.innerText.includes('Partial snapshot')"),
        false,
      )
      assert.equal(
        await page.evaluate(`(() => {
          const flow = document.querySelector('[data-kernel-flow]')
          return !!flow && !flow.innerText.includes('ESTABLISHED') &&
            flow.innerText.includes('1602') && flow.innerText.includes('10.0.0.3') &&
            flow.innerText.includes('25 B/s') && flow.innerText.includes('0 B/s')
        })()`),
        true,
      )
      assert.equal(
        await page.evaluate(`(() => {
          const flow = document.querySelector('[data-kernel-flow]')
          return [...flow.querySelectorAll('[data-kernel-endpoints] [role="img"]')].map(el => el.getAttribute('aria-label')).join(',') === 'Original,Reply' &&
            !flow.innerText.includes('Original') && !flow.innerText.includes('Reply')
        })()`),
        true,
      )
      const endpoints =
        await page.evaluateJson(`JSON.stringify([...document.querySelectorAll('[data-kernel-flow]')].slice(0,3).map(flow => ({
        left: [...flow.querySelectorAll('[data-flow-left]')].map(el => el.innerText.trim()),
        right: [...flow.querySelectorAll('[data-flow-right]')].map(el => el.innerText.trim()),
      })))`)
      assert.deepEqual(endpoints, [
        { left: ['192.0.2.1:30725'], right: ['198.51.100.2:12011', '10.0.0.3:12011'] },
        { left: ['10.0.0.1:50100'], right: ['192.168.0.2:443'] },
        { left: ['10.0.0.7:50101', '203.0.113.8:50101'], right: ['198.51.100.6:443'] },
      ])
      assert.equal(
        await page.evaluate(
          "document.querySelector('[data-kernel-flow]').innerText.includes('fixture.example')",
        ),
        true,
      )
      assert.equal(
        await page.evaluate(
          "document.querySelectorAll('[data-kernel-flow]')[1].innerText.includes('Fixture device')",
        ),
        true,
      )
      assert.equal(
        await page.evaluate(
          "document.querySelectorAll('[data-kernel-flow]')[2].innerText.includes('expired.example')",
        ),
        false,
      )
      await search(page, 'Fixture device')
      await expectCount(page, 1)
      await clickVisible(page, '[data-kernel-reset]')
      await expectCount(page, 6)
      if (tableMode) {
        const metrics = await page.evaluateJson(`(() => {
          const table = document.querySelector('[data-kernel-table-container] table')
          const groups = [...table.querySelectorAll('[data-kernel-flow]')]
          const headers = [...table.querySelectorAll('th')].map(th => th.innerText.trim())
          return JSON.stringify({
            headers,
            stripes: groups.map(group => [...group.rows].map(row => getComputedStyle(row).backgroundColor)),
            font: getComputedStyle(groups[0].rows[0].cells[0]).fontSize,
            height: groups[0].rows[0].getBoundingClientRect().height,
            headFont: getComputedStyle(table.querySelector('th')).fontSize,
            scrollContainer: getComputedStyle(table.closest('[data-kernel-table-container]')).overflowX
          })
        })()`)
        const proxy = JSON.parse(proxyMetrics)
        assert.deepEqual(metrics.headers, [
          'Protocol',
          'NAT',
          'Connection',
          'Traffic',
          'Packets',
          'Rate',
        ])
        assert.equal(metrics.font, proxy.font)
        assert.equal(metrics.headFont, proxy.headFont)
        assert.equal(metrics.height, proxy.height)
        assert.equal(metrics.stripes[0][0], proxy.color)
        assert.deepEqual(metrics.stripes[0], [proxy.color, proxy.color])
        assert.deepEqual(metrics.stripes[2], metrics.stripes[0])
        assert.equal(metrics.stripes[1][0], metrics.stripes[1][1])
        assert.notEqual(metrics.stripes[0][0], metrics.stripes[1][0])
        assert.equal(metrics.scrollContainer, 'auto')
      }
      if (width === 375) {
        assert.equal(await page.evaluate("document.querySelectorAll('.tab-bar-item').length"), 6)
        assert.notEqual(
          null,
          await waitFor(() =>
            page.evaluate(
              `[...document.querySelectorAll('[data-kernel-filter], [data-kernel-search], [data-kernel-reset]')].every(el=>{const r=el.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth && r.width>0})`,
            ),
          ),
        )
      }
      if (tableMode) {
        await page.evaluate(
          "document.querySelector('[data-kernel-column=flowBytes]').scrollIntoView({block:'nearest',inline:'center'})",
        )
        await clickVisible(page, '[data-kernel-column="flowBytes"]')
        assert.notEqual(
          null,
          await waitFor(() =>
            page.evaluate(
              "document.querySelector('[data-kernel-column=flowBytes]').getAttribute('aria-sort') === 'descending'",
            ),
          ),
        )
        assert.equal(
          await page.evaluate(
            "document.querySelector('[data-kernel-flow]').innerText.includes('1602')",
          ),
          true,
        )
        await clickVisible(page, '[data-kernel-column="flowBytes"]')
        assert.notEqual(
          null,
          await waitFor(() =>
            page.evaluate(
              "document.querySelector('[data-kernel-column=flowBytes]').getAttribute('aria-sort') === 'ascending'",
            ),
          ),
        )
        assert.equal(
          await page.evaluate(
            "document.querySelector('[data-kernel-flow]').innerText.includes('192.0.2.9')",
          ),
          true,
        )
        assert.equal(
          await page.evaluate(
            "[...document.querySelectorAll('[data-kernel-flow]')].every(group=>group.rows.length===2)",
          ),
          true,
        )
        await clickVisible(page, '[data-kernel-column="flowBytes"]')
        assert.notEqual(
          null,
          await waitFor(() =>
            page.evaluate(
              "document.querySelector('[data-kernel-column=flowBytes]').getAttribute('aria-sort') === 'none'",
            ),
          ),
        )
        await page.evaluate(
          "document.querySelector('[data-kernel-table-container]').scrollLeft = 0",
        )
      }
      await selectOption(page, 'protocol', 'TCP')
      await expectCount(page, 2)
      await selectOption(page, 'nat', 'SNAT')
      await expectCount(page, 1)
      await selectOption(page, 'state', 'TIME_WAIT')
      await expectCount(page, 1)
      // Regex matches the response address and protocol, keeping both directions.
      await search(page, '^203\\.0\\.113\\.8 tcp')
      await expectCount(page, 1)
      assert.equal(
        await page.evaluate(
          "document.querySelector('[data-kernel-flow]').innerText.includes('10.0.0.7')",
        ),
        true,
      )
      assert.equal(await page.evaluate("!!document.querySelector('[data-kernel-flow] mark')"), true)
      await search(page, 'unmatched-address')
      await expectCount(page, 0)
      await clickVisible(page, '[data-kernel-reset]')
      await expectCount(page, 6)
      await selectOption(page, 'nat', 'No NAT')
      await expectCount(page, 4)
      await selectOption(page, 'state', 'No state')
      await expectCount(page, 4)
      await search(page, '[')
      await expectCount(page, 4) // Invalid regex matches the proxy page's behavior.
      await clickVisible(page, '[data-kernel-reset]')
      await expectCount(page, 6)
      await selectOption(page, 'network', 'Internal')
      await expectCount(page, 2)
      assert.equal(
        await page.evaluate(
          "document.querySelectorAll('[data-kernel-flow]')[1].innerText.includes('fd00::1')",
        ),
        true,
      )
      await selectOption(page, 'network', 'External')
      await expectCount(page, 4)
      assert.equal(
        await page.evaluate(
          "[...document.querySelectorAll('[data-kernel-flow]')].some(el=>el.innerText.includes('10.0.0.7'))",
        ),
        true,
      )
      assert.equal(
        await page.evaluate(
          "[...document.querySelectorAll('[data-kernel-flow]')].some(el=>el.innerText.includes('2001:db8::4'))",
        ),
        true,
      )
      assert.deepEqual(
        await page.evaluateJson(
          `JSON.stringify([...document.querySelectorAll('[data-flow-network]')].map(el=>el.innerText.trim()))`,
        ),
        ['Inbound', 'Outbound', 'Outbound', 'External'],
      )
      await selectOption(page, 'network', 'Inbound')
      await expectCount(page, 1)
      assert.equal(
        await page.evaluate("document.querySelector('[data-flow-network]').innerText.trim()"),
        'Inbound',
      )
      await selectOption(page, 'network', 'Outbound')
      await expectCount(page, 2)
      assert.deepEqual(
        await page.evaluateJson(
          `JSON.stringify([...document.querySelectorAll('[data-flow-network]')].map(el=>el.innerText.trim()))`,
        ),
        ['Outbound', 'Outbound'],
      )
      if (process.env.KERNEL_SCREENSHOTS) {
        await page.screenshot(
          `${process.env.KERNEL_SCREENSHOTS}/filtered-${width}-${mode || 'auto'}-${theme || 'light'}.png`,
        )
      }
      await clickVisible(page, '[data-kernel-reset]')
      await expectCount(page, 6)
      if (process.env.KERNEL_SCREENSHOTS) {
        await page.screenshot(
          `${process.env.KERNEL_SCREENSHOTS}/kernel-${width}-${mode || 'auto'}-${theme || 'light'}.png`,
        )
      }
      await clickVisible(page, '.join:has([data-kernel-tab]) > button:first-child')
      assert.notEqual(
        null,
        await waitFor(() => page.evaluate("!document.querySelector('[data-kernel-flow]')")),
      )
    } else {
      assert.equal(await page.evaluate('!!' + button), false)
    }
    console.log(
      `✓ ${width}px ${mode || 'auto'} ${theme || 'light'} ${secret === undefined ? 'unsupported' : 'kernel'}`,
    )
    await page.close()
  }
} finally {
  await harness.close()
}
