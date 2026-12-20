import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { addBundle, clickControl, openPlugins, pluginTab, q, revealTarget, writeInertBundle, type Pilot } from '@miorin/dsh-plugin-shots'

const demoName = 'demo-notes'
const demoTitle = '演示便笺'
const tab = pluginTab('dsh-local-plugin-reload')
const card = q('.dsh-local-card-open')
const demoCard = `[...document.querySelectorAll('.dsh-local-card-open')].find(button => button.innerText.trim() === '${demoName}') ?? null`
const dialog = q('dialog.dsh-local-dialog[open]')

const pilot: Pilot = {
  async seed({ home }) {
    const demoRoot = process.platform === 'win32' ? join(home, 'fixtures') : '/tmp/dsh-demo-plugins'
    const directory = join(demoRoot, demoName)
    await rm(directory, { recursive: true, force: true })
    await writeInertBundle(directory, demoName, demoTitle)
    try {
      await addBundle(home, `link:${directory}`)
    } catch (error) {
      if (process.platform !== 'win32') await rm(demoRoot, { recursive: true, force: true })
      throw error
    }
    return async () => {
      if (process.platform !== 'win32') await rm(demoRoot, { recursive: true, force: true })
    }
  },
  scenes: [
    {
      id: 'entry',
      async capture(page) {
        await openPlugins(page)
        await clickControl(page, tab, 'Local plugins tab')
        const witness = await page.waitFor(`(() => {
          const tab = (${tab});
          const cards = [...document.querySelectorAll('.dsh-local-card')].map(card => ({
            name: card.querySelector('.dsh-local-card-open').innerText.trim(),
            badge: card.querySelector('.dsh-local-badge').innerText.trim(),
            enabled: card.querySelector('[role="switch"]').getAttribute('aria-checked'),
          }));
          return tab?.getAttribute('aria-selected') === 'true' && (${card})
            && cards.some(card => card.name === '${demoName}' && card.badge === '本地' && card.enabled === 'true')
            && { tab: tab.innerText.trim(), cards };
        })()`)
        return { finder: q('[role="tabpanel"]:has(.dsh-local-list)'), padding: 12, witness }
      },
    },
    {
      id: 'main',
      async capture(page) {
        await openPlugins(page)
        if (await page.eval(`(${tab})?.getAttribute('aria-selected') !== 'true'`)) await clickControl(page, tab, 'Local plugins tab')
        await clickControl(page, demoCard, 'demo notes local card')
        await clickControl(page, q('.dsh-local-badge-button'), 'Local reload badge')
        await clickControl(page, q('.dsh-local-source-row button[type="submit"]'), 'open destructive reload confirmation')
        const witness = await page.waitFor(`(() => {
          const el = (${dialog});
          const heading = el?.querySelector('h3')?.innerText.trim();
          const name = el?.querySelector('strong')?.innerText.trim();
          const warnings = el?.querySelector('[role="status"]')?.innerText.trim();
          const spec = el?.querySelector('code')?.innerText.trim();
          const buttons = [...(el?.querySelectorAll('footer button') ?? [])].map(e => e.innerText.trim());
          if (heading !== '破坏性重载' || name !== '${demoName}' || !warnings?.includes('重装失败')
            || !spec?.startsWith('link:/') || !spec.endsWith('/${demoName}')
            || buttons.join('/') !== '取消/卸载并重新安装') return false;
          return { heading, name, warnings, source: { kind: 'link', fixture: spec.split('/').at(-1) }, buttons };
        })()`)
        await revealTarget(page, dialog)
        return { finder: dialog, padding: 22, isolate: true, witness }
      },
    },
  ],
}
export default pilot
