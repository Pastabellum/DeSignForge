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
let saved = '', approve = false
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
    open: () => name === plan && !!saved, read: () => saved, close(){}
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
    assert.match(await status.textContent(), /brushes and styles/i)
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
    await page.locator('summary').click()
    for (const width of [170, 241, 304]) {
      await page.setViewportSize({width, height: 215})
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    }
    assert.deepEqual(errors, [])
    console.log('Passed CEP commands, escaped and Windows paths, banner creation, cancellation and narrow layouts')
  } finally { await browser.close() }
}
test().catch(e => { console.error(e); process.exitCode = 1 })
