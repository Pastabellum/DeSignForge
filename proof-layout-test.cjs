// Execute the real proof planner and drawer against an in-memory Illustrator surface.
// Text widths are estimates. Check font metrics and PDF output in Illustrator.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const source = fs.readFileSync(path.join(__dirname, 'ProofPress.jsx'), 'utf8')
const globals = {
  app: {textFonts: {getByName: name => name}}, Justification: {LEFT: 'left', CENTER: 'center'},
  File: name => ({name, exists: fs.existsSync(name)}), RGBColor: class {}, RasterizeOptions: class {},
  ElementPlacement: {}, Transformation: {}
}
const {collect, snapshot, layout, draw, quickSheet, proofSpecs} = new Function(...Object.keys(globals),
  'return ' + source.slice(source.indexOf('(function(){'), source.indexOf('try{withUnits(main)')) +
  'return {collect,snapshot,layout,draw,quickSheet,proofSpecs};})();')(...Object.values(globals))

function banner(width, height) {
  const outer = [-72, height * 72 + 72, width * 72 + 72, -72]
  const item = name => ({name, typename: 'RasterItem', geometricBounds: outer,
    parent: {typename: 'Layer', name}, duplicate() {return {...this, resize(){}, translate(){}, move(){}}}})
  const guide = {...item('Finished edge - nonprinting'), typename: 'PathItem', guides: true, closed: true,
    geometricBounds: [0, height * 72, width * 72, 0]}
  const pageItems = [item('Artwork'), item('Bleed logos'), item('Grommet centers - PRINT'), guide]
  const artboards = [{name: 'Demo banner', artboardRect: outer}]
  artboards.getActiveArtboardIndex = () => 0
  return {artboards, pageItems, activate(){}}
}

function render(width, height, changes = {}, colors = 0, quick = false) {
  const src = banner(width, height)
  const [plan] = collect(src, 2)
  snapshot([plan])
  plan.cards = Array.from({length: colors}, (_, i) => ({label: (185 + i) + ' C', color: [150, 10, 20]}))
  const a = {width, height, title: 'Festival banner', company: 'Demo Events', contact: 'Pat Jones',
    site: 'Main gate', designer: 'Alex', sales: 'Sam', id: 'DEMO-101', product: '1 of 1', rev: '02',
    qty: '3', sides: '1', material: '13oz Banner', graphics: 'Full Color Print', finish: 'Hemmed edges', ...changes}
  proofSpecs(a)
  const sheet = quick ? quickSheet(plan, 1, 'demo') :
    {plan, a, L: layout(plan.w, plan.h, +a.qty, +a.sides), dim: true, shape: 0, ppi: 200}
  const {W, H} = sheet.L
  const labels = [], tiles = [], backgrounds = [], overflow = [], previews = []
  const layer = () => ({
    groupItems: {add: () => ({})},
    placedItems: {add: () => ({embed() {backgrounds.push(this)}})},
    pathItems: {add: () => ({setEntirePath(){}}), rectangle(top, left, width, height) {
      const rect = {top: H - top, left, width, height}
      tiles.push(rect)
      return rect
    }},
    textFrames: {add() {
      const t = {textRange: {paragraphAttributes: {}, characterAttributes: {}},
        get height() {return this.textRange.characterAttributes.size},
        get width() {return this.contents.length * this.height * .53}}
      labels.push(t)
      return t
    }}
  })
  const doc = {activate(){}, artboards: {0: {artboardRect: [0, H, W, 0]}, setActiveArtboardIndex(){}},
    layers: {0: layer(), add: layer}, rasterize(group, bounds) {previews.push(bounds)}}
  draw(src, doc, sheet, 0, 1, {fsName: quick ? 'no-templates' : __dirname}, overflow)
  const fields = {}
  for (const t of labels) {
    assert.ok(!fields[t.name], 'Duplicate field ' + t.name)
    fields[t.name] = {value: t.contents, x: t.left, y: H - t.top + t.height / 2, w: t.width, h: t.height,
      align: t.textRange.paragraphAttributes.justification, ...t.textRange.characterAttributes}
  }
  return {fields, tiles, backgrounds, previews, overflow}
}

function checkLayout(w, h, name, W, H, qty, faces, notes, designer, sales) {
  const B = H - 160
  const count = W > H ? 7 : 5
  const data = render(w, h, {note: 'Verify site', note2: 'Deliver flat'}, count)
  const {fields, tiles, backgrounds, previews, overflow} = data
  assert.deepEqual(overflow, [])
  assert.equal(backgrounds.length, 1)
  const bg = backgrounds[0]
  assert.equal(path.basename(bg.file.name), name)
  assert.deepEqual([bg.position, bg.width, bg.height], [[0, H], W, H])
  const png = fs.readFileSync(bg.file.name)
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [4 * W, 4 * H])
  assert.equal(previews.length, 1)
  const [x1, y1, x2, y2] = previews[0]
  assert.ok(x1 >= 16 && x2 <= W - 16 && H - y1 >= 130 && H - y2 < B)
  assert.ok(Math.abs((x2 - x1) / (y1 - y2) - w / h) < 1e-6)
  for (const [key, value, x, y] of [
    ['designer', 'Alex', designer, 60], ['sales', 'Sam', sales, 60],
    ['size', w + '″ x ' + h + '″', 24, B + 21], ['qty', '3', qty, B + 21],
    ['faces', 'Single', faces, B + 21], ['note', 'Verify site', notes, B + 16],
    ['note2', 'Deliver flat', notes, B + 25], ['material', '13oz Banner', 92, B + 53],
    ['graphics', 'Full Color Print', 92, B + 65], ['finish', 'Hemmed edges', 92, B + 77]
  ]) {
    const t = fields['PP_' + key]
    assert.deepEqual([t.value, t.align], [value, 'left'], key)
    assert.ok(Math.abs(t.x - x) < .01 && Math.abs(t.y - y) < .01, key)
  }
  assert.equal(fields.PP_width.value, w + '″')
  assert.equal(fields.PP_height.value, h + '″')
  assert.ok(!Object.values(fields).some(t => /^(Designer:|Salesperson:)|sq ft|ft²/.test(t.value)))
  for (const key of ['PP_scale', 'PP_area', 'PP_total', 'PP_targets']) assert.ok(!fields[key])
  const plain = render(w, h, {sides: ''}, count)
  assert.deepEqual(plain.tiles, tiles, 'Notes must not change the color target area')
  assert.equal(plain.fields.PP_faces.value, '-')
  assert.equal(plain.fields.PP_note.value, '-')
  assert.equal(plain.fields.PP_note.x, notes)
  assert.equal(tiles.length, count)
  for (const [i, tile] of tiles.entries()) {
    assert.ok(tile.left >= W / 2 + 9 && tile.left + tile.width <= W - 24)
    assert.ok(tile.top >= B + 46 && tile.top + tile.height < B + 89)
    assert.equal(fields[tile.name + '_code'].value, (185 + i) + ' C')
  }
}

function test() {
  checkLayout(84, 36, 'Wide-2027.png', 792, 612, 221.11, 295.51, 377, 208, 360)
  checkLayout(36, 60, 'Tall-2027.png', 612, 792, 176.27, 232.67, 290.76, 200.35, 303.07)
  const double = render(84, 36, {sides: '2', finish: 'Hemmed edges + 18" Spaced Grommets', note2: 'Keep flat'})
  assert.equal(double.fields.PP_faces.value, 'Double')
  assert.equal(double.fields.PP_finish.value, '18" Spaced Grommets')
  assert.equal(double.fields.PP_note.value, 'Keep flat')
  assert.equal(double.fields.PP_targets.value, '-')
  assert.equal(render(84, 36, {sides: '2'}).fields.PP_finish.value, '-')
  const vinyl = render(84, 36, {title: 'ARLON vinyl', material: 'Arlon 4500GLX cast vinyl',
    graphics: 'Arlon DPF 4600 printed vinyl', finish: 'Matte laminate'}).fields
  assert.deepEqual([vinyl.PP_title.value, vinyl.PP_material.value, vinyl.PP_graphics.value],
    ['vinyl', 'cast vinyl', 'printed vinyl'])
  assert.ok(render(36, 60, {note: 'Too long '.repeat(40)}).overflow.some(x => x.includes('Notes')))
  const quick = render(300, 100, {}, 0, true)
  assert.equal(quick.backgrounds.length, 0)
  assert.equal(quick.fields.Review.value, 'INTERNAL REVIEW')
  assert.ok(!quick.fields.PP_company && !quick.fields.PP_material)
  assert.match(quick.fields.PP_scale.value, /208\.333 sq ft/)

  const src = banner(84, 36)
  for (const mode of [2, 3]) {
    const [plan] = collect(src, mode)
    assert.deepEqual([plan.w, plan.h, plan.outline], [84, 36, 1])
    assert.deepEqual(plan.items, [src.pageItems[0]])
  }
  const edge = src.pageItems.pop()
  assert.equal(collect(src, 2)[0].w, 86)
  src.pageItems.push({...edge, closed: false})
  assert.equal(collect(src, 2)[0].w, 86)
  src.pageItems.push(edge, {...edge})
  assert.throws(() => collect(src, 3), /Multiple finished edges/)
  console.log('Passed both 2027 layouts, notes, colors, banner trim, face edits, vinyl and Quick Proof')
}

if (require.main === module) test()
module.exports = {render}
