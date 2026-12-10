import { PAINT_PRESETS } from '../../store/useGarageStore'

/* Pencocokan nama material/mesh GLB. Urutan penting (tail sebelum head). */
const PAINT_RX = /(body|paint|shell)/i
const GLASS_RX = /(glass|window|windscreen|windshield)/i
const TRIM_RX = /trim.*(black|dark)|car_trim_black|window.*(edge|dot)/i
const TAIL_RX = /(tail|brake.?light|rear.?light|light.?red|red.?light)/i
const HEAD_RX = /(head.?light|headlamp|drl|lightbar|light.?white|light)/i
const RIM_RX = /(?:^|_)rim(?:_|$)|alloy|wheel.?metal|spoke|wheel.*(cover|lip)/i
const TIRE_RX = /(tire|tyre|rubber)/i
const INVISIBLE_RX = /invisible/i

function applyPaint(material, { bodyColor, paintType }) {
  const preset = PAINT_PRESETS[paintType] || PAINT_PRESETS.glossy
  if (material.color) material.color.set(bodyColor)
  material.metalness = preset.metalness
  material.roughness = preset.roughness
  if ('clearcoat' in material) {
    material.clearcoat = paintType === 'matte' ? 0 : 0.9
    material.clearcoatRoughness = paintType === 'matte' ? 0.8 : 0.08
  }
  material.needsUpdate = true
}

function applyGlass(material, { windowTint }) {
  if (material.color) material.color.set('#0a1016')
  material.transparent = true
  material.opacity = 0.32 + windowTint * 0.58
  material.roughness = 0.05
  material.metalness = 0
  material.depthWrite = false
  if ('clearcoat' in material) {
    material.clearcoat = 1
    material.clearcoatRoughness = 0.05
  }
  material.needsUpdate = true
}

function applyHeadlight(material, { headlightsOn }) {
  if ('emissive' in material) {
    material.emissive.set('#dff2ff')
    material.emissiveIntensity = headlightsOn ? 1.9 : 0.05
  }
  material.needsUpdate = true
}

/** Clear lens over the 911 headlights: glassy, no blow-out bloom. */
function applyHeadlightLens(material, { headlightsOn }) {
  if (material.color) material.color.set(headlightsOn ? '#cfe6f5' : '#8fa2b2')
  material.metalness = 0.1
  material.roughness = 0.08
  if (material.transparent) {
    material.opacity = headlightsOn ? 0.3 : 0.22
    material.depthWrite = false
  }
  if ('emissive' in material) {
    material.emissive.set('#dff2ff')
    material.emissiveIntensity = headlightsOn ? 0.2 : 0
  }
  material.needsUpdate = true
}

function applyTaillight(material) {
  if (material.color) material.color.set('#2a0006')
  if ('emissive' in material) {
    material.emissive.set('#ff1a2e')
    material.emissiveIntensity = 0.9
  }
  material.needsUpdate = true
}

function applyRim(material, { wheelColor }) {
  if (material.color) material.color.set(wheelColor)
  material.metalness = 0.92
  material.roughness = 0.28
  material.needsUpdate = true
}

function applyTire(material) {
  if (material.color) material.color.set('#0b0b0d')
  material.metalness = 0
  material.roughness = 0.92
  material.needsUpdate = true
}

/** Window surround / molding: model ships it light, R34 trim is dark. */
function applyTrim(material) {
  if (material.color) material.color.set('#141619')
  material.metalness = 0.15
  material.roughness = 0.58
  material.needsUpdate = true
}

/** Bright chrome parts (badges, handles, exhaust tips) - keep neutral. */
function applyChrome(material) {
  if (material.color) material.color.set('#6e747c')
  material.metalness = 0.9
  material.roughness = 0.34
  material.needsUpdate = true
}

function tuneMaterial(material, meshName, opts, mode) {
  const name = `${material.name || ''} ${meshName || ''}`

  if (mode === 'wheel') {
    // File velg/ban berdiri sendiri: semua permukaan = velg, kecuali karet.
    if (TIRE_RX.test(name)) applyTire(material)
    else applyRim(material, opts)
    return
  }

  if (mode === 'headlight') {
    if (GLASS_RX.test(name)) applyGlass(material, opts)
    else if (/(glow|bulb|drl|light|led|emissive)/i.test(name)) applyHeadlight(material, opts)
    else applyPaint(material, { bodyColor: '#0c0c0e', paintType: 'matte' })
    return
  }

  if (mode === 'brake') {
    // Brake kit sudah punya material sendiri (disc metal + caliper gelap).
    return
  }

  if (TAIL_RX.test(name)) applyTaillight(material)
  else if (/headlight_?cover/i.test(name)) applyHeadlightLens(material, opts)
  else if (HEAD_RX.test(name)) applyHeadlight(material, opts)
  else if (TRIM_RX.test(name)) applyTrim(material)
  else if (GLASS_RX.test(name)) applyGlass(material, opts)
  else if (RIM_RX.test(name)) applyRim(material, opts)
  else if (TIRE_RX.test(name)) applyTire(material)
  else if (/trim.?(white|chrome)/i.test(name)) applyTrim(material)
  else if (/chrome/i.test(name)) applyChrome(material)
  else if (PAINT_RX.test(name)) applyPaint(material, opts)
}

/**
 * Traverse scene GLB dan terapkan warna/finishing sesuai state garage.
 * mode: 'body' (default) | 'wheel' | 'headlight'
 * Aman untuk material tunggal maupun array.
 */
export function applyCarMaterials(root, opts = {}, mode = 'body') {
  if (!root) return

  // Satu clone per material sumber, bukan per mesh. Porsche punya 78 mesh
  // tetapi hanya 38 material; tanpa cache ini setiap mesh memicu clone dan
  // kompilasi shader sendiri.
  const clones = new Map()

  const tuneOne = (source, meshName) => {
    if (!source) return source
    let material = clones.get(source)
    if (!material) {
      material = source.userData?.__carClone ? source : source.clone()
      material.userData = { ...(material.userData || {}), __carClone: true }
      clones.set(source, material)
      tuneMaterial(material, meshName, opts, mode)
    }
    return material
  }

  root.traverse((object) => {
    if (!object.isMesh) return
    const mats = Array.isArray(object.material) ? object.material : [object.material]
    if (mats.some((m) => m && INVISIBLE_RX.test(m.name || ''))) {
      object.visible = false
      return
    }
    object.castShadow = true
    object.receiveShadow = true

    if (Array.isArray(object.material)) {
      object.material = object.material.map((m) => tuneOne(m, object.name))
    } else if (object.material) {
      object.material = tuneOne(object.material, object.name)
    }
  })
}
