// Run with node banner-test.js. Studio --test exercises settings persistence on Windows.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const read = file => fs.readFileSync(file, 'utf8').replace(/\r/g, '')
const script = read('Create Banner.jsx').replace(/^#target.*\n/, '')
const palette = JSON.parse(read('DeSignForge.jsx').match(/gen\.onClick=function\(\)\{dispatch\((.*)\);\};/)[1])
assert.equal(script.split('try{\n var made=build(File')[0], palette.replace(/\r/g, '').split('try{return build(File')[0])
const settings = read('Banner.cs').match(/var values=new\[\]\{(.*),BannerSettingsVersion\};/)[1]
const [width, height, bleed, , inset, size, , logoHeight] = JSON.parse('[' + settings + ']').map(Number)
assert.equal(size, 0.75)
assert.ok(inset + size / 2 + 0.02 < bleed)
assert.ok(inset - size / 2 - 0.02 > 0)

function render(scale, cross, available) {
  const logo = 'C:/Shop files/Linked logo.ai'
  const plan = ['SF4', [width, height, bleed, size, logoHeight, scale, cross, 0, 0].join(' '),
    logo, 'M ' + inset + ' -' + inset, 'L 10 -0.5 0 5'].join('\r\n')
  const marks = [], links = [], errors = []
  const pathItems = {
    ellipse(y, x, w, h) { marks.push([w, h]); return {} },
    add() { return {setEntirePath(points) { marks.push(points[1]) }} }
  }
  const layers = [{}]
  layers.add = () => ({
    pathItems: {rectangle() { return {} }},
    groupItems: {add() { return {pathItems} }},
    placedItems: {add() { return {
      set file(f) { links.push(f.fsName) }, remove() {},
      duplicate() { return {visibleBounds: [0, 8, 16, 0], resize(k) { this.visibleBounds = this.visibleBounds.map(n => n * k / 100) },
        translate(x, y) { this.visibleBounds = this.visibleBounds.map((n, i) => n + (i % 2 ? y : x)) }} }
    }}}
  })
  let created = 0
  vm.runInNewContext(script, {
    Folder: {myDocuments: {fsName: '/docs'}},
    File: path => path.endsWith('banner-plan.txt')
      ? {open: () => true, read: () => plan, close() {}}
      : {exists: available, fsName: path},
    app: {documents: {add() { created++; return {layers, artboards: [{artboardRect: [0, 0]}], close() {}} }}, redraw() {}},
    CMYKColor: function () {}, DocumentColorSpace: {}, StrokeCap: {}, ElementPlacement: {}, SaveOptions: {},
    alert: msg => errors.push(msg), confirm: () => true
  }, {timeout: 1000})
  if (!available) {
    assert.match(errors.join(' '), /Logo file unavailable/)
    assert.equal(created, 0)
    return
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(links, [logo])
  const span = size * 72 / scale
  if (cross) {
    assert.equal(marks.length, 4)
    assert.ok(Math.abs(marks[0][0] - marks[2][0] - span) < 1e-9)
    assert.ok(Math.abs(marks[1][1] - marks[3][1] - span) < 1e-9)
  } else assert.deepEqual(marks, [[span, span]])
}
for (const scale of [1, 10]) for (const cross of [0, 1]) render(scale, cross, true)
render(1, 1, false)
console.log('Banner marks at full and 1:10 scale, linked file placement, unavailable link and palette parity passed')
