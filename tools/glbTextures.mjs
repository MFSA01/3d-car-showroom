import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'

const GLB_MAGIC = 0x46546c67
const CHUNK_JSON = 0x4e4f534a
const CHUNK_BIN = 0x004e4942

function readChunks(buffer) {
  const chunks = []
  let offset = 12
  while (offset < buffer.length) {
    const length = buffer.readUInt32LE(offset)
    const type = buffer.readUInt32LE(offset + 4)
    chunks.push({ type, data: buffer.subarray(offset + 8, offset + 8 + length) })
    offset += 8 + length
  }
  return chunks
}

function buildGlb(json, bin) {
  const jsonData = Buffer.from(JSON.stringify(json))
  const jsonLength = Math.ceil(jsonData.length / 4) * 4
  const binLength = Math.ceil(bin.length / 4) * 4
  const total = 12 + 8 + jsonLength + (binLength ? 8 + binLength : 0)
  const out = Buffer.alloc(total)
  out.writeUInt32LE(GLB_MAGIC, 0)
  out.writeUInt32LE(2, 4)
  out.writeUInt32LE(total, 8)
  out.writeUInt32LE(jsonLength, 12)
  out.writeUInt32LE(CHUNK_JSON, 16)
  jsonData.copy(out, 20)
  out.fill(0x20, 20 + jsonData.length, 20 + jsonLength)
  if (binLength) {
    const at = 20 + jsonLength
    out.writeUInt32LE(binLength, at)
    out.writeUInt32LE(CHUNK_BIN, at + 4)
    bin.copy(out, at + 8)
  }
  return out
}

/**
 * glTF-Transform selalu menanam tekstur eksternal ke dalam GLB. Untuk kit R34
 * tekstur seperti carbon_weave.png dipakai bersama banyak part; menanamnya
 * per part justru menduplikasi unduhan. Kembalikan tekstur yang byte-nya sama
 * dengan file di textures/ menjadi URI eksternal.
 *
 * @param {string} file path GLB yang sudah ditulis glTF-Transform
 * @returns {{externalized:number, removedViews:number}}
 */
export function externalizeImages(file) {
  const buffer = readFileSync(file)
  if (buffer.length < 20 || buffer.readUInt32LE(0) !== GLB_MAGIC) {
    return { externalized: 0, removedViews: 0 }
  }
  const chunks = readChunks(buffer)
  const jsonChunk = chunks.find((chunk) => chunk.type === CHUNK_JSON)
  const binChunk = chunks.find((chunk) => chunk.type === CHUNK_BIN)
  if (!jsonChunk || !binChunk) return { externalized: 0, removedViews: 0 }

  let json
  try {
    json = JSON.parse(jsonChunk.data.toString('utf8'))
  } catch {
    return { externalized: 0, removedViews: 0 }
  }

  const images = json.images || []
  const bufferViews = json.bufferViews || []
  if (!images.length || !bufferViews.length) return { externalized: 0, removedViews: 0 }

  const textureDir = path.join(path.dirname(file), 'textures')
  if (!existsSync(textureDir)) return { externalized: 0, removedViews: 0 }

  const byHash = new Map()
  for (const name of readdirSync(textureDir)) {
    const textureFile = path.join(textureDir, name)
    if (!statSync(textureFile).isFile()) continue
    const hash = createHash('sha1').update(readFileSync(textureFile)).digest('hex')
    byHash.set(hash, textureFile)
  }

  // Hanya bufferView yang eksklusif milik gambar yang boleh dilepas.
  const usedElsewhere = new Set()
  for (const accessor of json.accessors || []) {
    if (accessor.bufferView != null) usedElsewhere.add(accessor.bufferView)
  }
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const draco = prim.extensions?.KHR_draco_mesh_compression
      if (draco?.bufferView != null) usedElsewhere.add(draco.bufferView)
      const meshopt = prim.extensions?.EXT_meshopt_compression
      if (meshopt?.bufferView != null) usedElsewhere.add(meshopt.bufferView)
    }
  }

  const remove = new Set()
  let externalized = 0
  for (const image of images) {
    if (image.bufferView == null) continue
    const view = bufferViews[image.bufferView]
    if (!view) continue
    const start = view.byteOffset ?? 0
    const bytes = binChunk.data.subarray(start, start + view.byteLength)
    const match = byHash.get(createHash('sha1').update(bytes).digest('hex'))
    if (!match || usedElsewhere.has(image.bufferView)) continue
    const relative = path.relative(path.dirname(file), match).split(path.sep).join('/')
    remove.add(image.bufferView)
    image.uri = relative
    delete image.bufferView
    externalized += 1
  }

  if (!remove.size) return { externalized, removedViews: 0 }

  const indexMap = new Map()
  const remaining = []
  bufferViews.forEach((view, index) => {
    if (remove.has(index)) return
    indexMap.set(index, remaining.length)
    remaining.push(view)
  })

  const chunksOut = []
  let offset = 0
  for (const view of remaining) {
    const start = view.byteOffset ?? 0
    const bytes = binChunk.data.subarray(start, start + view.byteLength)
    const aligned = Math.ceil(offset / 4) * 4
    if (aligned > offset) chunksOut.push(Buffer.alloc(aligned - offset))
    view.byteOffset = aligned
    chunksOut.push(bytes)
    offset = aligned + bytes.length
  }
  const newBin = Buffer.concat(chunksOut)
  json.bufferViews = remaining
  if (json.buffers?.[0]) json.buffers[0].byteLength = newBin.length

  const remap = (node) => {
    if (Array.isArray(node)) {
      node.forEach(remap)
      return
    }
    if (!node || typeof node !== 'object') return
    if (typeof node.bufferView === 'number' && indexMap.has(node.bufferView)) {
      node.bufferView = indexMap.get(node.bufferView)
    }
    Object.values(node).forEach(remap)
  }
  remap(json)

  writeFileSync(file, buildGlb(json, newBin))
  return { externalized, removedViews: remove.size }
}
