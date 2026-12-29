// Load the actual CEP panel in Chromium and route its commands through host.jsx.
// Illustrator file access and document creation stay in memory.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const vm = require('node:vm')
const {chromium} = require('playwright')

const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8')
const home = "C:/Users/Pat O'Neil"
const extension = home + '/AppData/Roaming/Adobe/CEP/extensions/DeSignForge Studio'
const plan = home + '/Documents/SignForge/banner-plan.txt'
const banner = new vm.Script(read('Create Banner.jsx').replace(/^#target illustrator/, ''))
const loaded = [], alerts = [], documents = []
let saved = '', approve = false, inventory = ''
const layers = [{}]
layers.add = () => {
  const layer = {pathItems: {rectangle: () => ({})}}
  layers.push(layer)
  return layer
}
documents.add = (space, width, height) => {
  const doc = {space, width, height, artboards: [{artboardRect: [0, height, width, 0]}], layers}
  documents.push(doc)
  return doc
}
const host = vm.createContext({
  Folder: Object.assign(name => name, {myDocuments: {fsName: home + '/Documents'}}),
  File: name => ({
    fsName: name, exists: [extension + '/CreateBanner.jsx', extension + '/ProofPress.jsx'].includes(name),
    open: () => name === plan ? !!saved : name.endsWith('/inventory7.txt'),
    read: () => name === plan ? saved : inventory, close(){}
  }),
  app: {documents, redraw(){}}, CMYKColor: class {}, DocumentColorSpace: {CMYK: 'CMYK'},
  confirm: () => approve, alert: message => alerts.push(message),
  $: {evalFile(file) {
    loaded.push(file.fsName)
    if (file.fsName === extension + '/CreateBanner.jsx') return banner.runInContext(host)
  }}
})
vm.runInContext(read('host.jsx'), host)

async function test() {
  const browser = await chromium.launch({executablePath: process.env.CHROME || chromium.executablePath()})
  try {
    const page = await browser.newPage({viewport: {width: 170, height: 215}})
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(3500)
    await page.exposeFunction('dispatch', expression => {
      // Parse the argument list as JSON. Never execute browser-supplied code.
      const [, args] = /^dsfPanel7\((.*)\)$/.exec(expression)
      return host.dsfPanel7(...JSON.parse('[' + args + ']'))
    })
    await page.addInitScript(location => {
      window.extensionPath = location
      window.__adobe_cep__ = {
        getSystemPath: key => key === 'extension' ? window.extensionPath : '',
        evalScript: (expression, done) => window.dispatch(expression).then(done)
      }
    }, 'file:///' + encodeURI(extension))
    await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href)
    const ready = () => page.waitForFunction(() => !document.querySelector('main').inert)
    await ready()
    const status = page.getByRole('status')
    assert.equal(await status.textContent(), '')
    assert.equal(await page.locator('details').getAttribute('open'), null)
    assert.equal(await page.locator('#theme').inputValue(), 'forge')
    const theme = page.getByRole('combobox', {name:'Theme'})
    const palette = async () => page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      backdrop: getComputedStyle(document.body).backgroundColor,
      primary: getComputedStyle(document.querySelector('#proofpress')).backgroundColor,
    }))
    for (const [name, backdrop, primary] of [
      ['forge', 'rgb(27, 27, 30)', 'rgb(197, 30, 36)'],
      ['light', 'rgb(244, 244, 245)', 'rgb(197, 30, 36)'],
      ['classic', 'rgb(20, 38, 56)', 'rgb(115, 224, 190)']
    ]) {
      await theme.selectOption(name)
      await page.reload()
      await ready()
      assert.deepEqual(await palette(), {theme:name, backdrop, primary})
      assert.equal(await theme.inputValue(), name)
    }
    await page.evaluate(() => localStorage.setItem('designforge.panel.theme', 'unrecognized'))
    await page.reload()
    await ready()
    assert.equal((await palette()).theme, 'forge')
    await page.locator('summary').press('Enter')
    assert.match(await page.locator('#empty').innerText(), /Index a library/)
    await page.locator('summary').press('Space')
    assert.equal(await page.locator('#q').isVisible(), false)
    await page.locator('#proofpress').press('Enter')
    await ready()
    assert.match(await status.textContent(), /Open artwork/)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'proofpress')
    const click = async (button, message) => {
      await page.locator('#' + button).click()
      await ready()
      assert.match(await status.textContent(), message)
    }
    await click('hardware', /Open your proof first/)
    await click('proofpress', /Open artwork/)
    assert.equal(loaded.length, 0)
    await click('banner', /Error:.*Save setup/)
    saved = 'SF4\r\n84 36 1 .75 .5 1 0 0 0\r\nNone\r\n'
    await click('banner', /cancelled/i)
    assert.equal(documents.length, 0)
    approve = true
    await click('banner', /Created banner/)
    assert.deepEqual(loaded, Array(3).fill(extension + '/CreateBanner.jsx'))
    assert.equal(documents.length, 1)
    const doc = documents[0]
    assert.deepEqual([doc.space, doc.width, doc.height], ['CMYK', 86 * 72, 38 * 72])
    assert.equal(doc.activeLayer.name, 'Artwork - Banner 84 x 36 in - 1 to 1')
    assert.equal(alerts.length, 2) // No proof for hardware, then no saved setup.
    await click('proofpress', /ProofPress closed/)
    await page.evaluate(p => { window.extensionPath = p }, extension.replaceAll('/', '\\'))
    await click('proofpress', /ProofPress closed/)
    assert.deepEqual(loaded.slice(-2), Array(2).fill(extension + '/ProofPress.jsx'))
    await page.evaluate(() => { window.extensionPath = 'C:/Missing panel' })
    await click('banner', /Reinstall.*CreateBanner\.jsx/)
    assert.equal(documents.length, 1)
    const rows = Array.from({length:13}, (_,i) => ['Brushes', 'Brush ' + i, 'C:/Ink.ai', 'C:/preview.png'].join('\t'))
    inventory = [...rows, rows[0], rows[1].replace('Brushes', 'Symbols')].join('\n')
    await page.setViewportSize({width:304,height:480})
    await page.reload()
    await ready()
    assert.equal(await page.locator('#q').isVisible(), true)
    assert.equal(await page.locator('#grid button').count(), 12)
    assert.match(await page.locator('#count').innerText(), /13 items/)
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight))
    await page.locator('#next').click()
    assert.equal(await page.locator('#grid button').count(), 1)
    assert.equal(await page.locator('#grid button').getAttribute('aria-label'), 'Apply Brush 12 (Brushes)')
    await page.locator('#q').fill('nothing matched')
    assert.match(await page.locator('#empty').innerText(), /No matches/)
    assert.equal(await page.locator('#next').isVisible(), false)
    await page.locator('#q').fill('ink.ai')
    assert.equal(await page.locator('#grid button').count(), 12)
    assert.equal(await page.locator('#prev').isDisabled(), true)
    for (const width of [170, 224, 226, 241, 261, 304]) {
      await page.setViewportSize({width, height: 215})
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    }
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
      get(){throw new Error('Storage is disabled')}
    }))
    await page.reload()
    await ready()
    await theme.selectOption('light')
    assert.equal((await palette()).theme, 'light')
    assert.match(await status.textContent(), /this session/)
    assert.deepEqual(errors, [])
    console.log('Passed CEP commands, escaped and Windows paths, banner creation, cancellation, three themes, disabled storage, library search, keyboard and narrow layouts')
  } finally { await browser.close() }
}
test().catch(e => { console.error(e); process.exitCode = 1 })
