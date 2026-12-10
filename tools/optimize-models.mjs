/**
 * Optimasi aset runtime — jalankan sekali setiap aset berubah:
 *
 *   npm run optimize:models
 *
 * File yang sudah memakai Draco dilewati agar tidak terkompresi dua kali.
 * Gunakan `npm run optimize:models -- --force` setelah sengaja mengganti aset
 * dengan versi non-Draco bernama sama.
 *
 * Pipeline per file: (join opsional) -> prune -> draco. Urutan penting:
 * draco harus terakhir, karena prune membuka kembali data terkompresi dan
 * menulis ulang GLB tanpa kompresi.
 *
 * Porsche digabung per material (78 draw call -> 38) sebelum Draco.
 * Wedge tidak digabung karena nama node roda dipakai untuk hide roda bawaan.
 */
import { execSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs'
import path from 'node:path'
import { externalizeImages } from './glbTextures.mjs'

const CLI = 'npx --no-install gltf-transform'
const TMP_DIR = 'node_modules/.tmp-models'
const r34Dir = 'public/models/r34'

const files = [
  { file: 'public/models/911/porsche_911_turbo_s.glb', join: true },
  { file: 'public/models/alloy-wheel.glb' },
  { file: 'public/models/car-tire.glb' },
  ...readdirSync(r34Dir)
    .filter((name) => name.endsWith('.glb'))
    .map((name) => ({ file: path.join(r34Dir, name) })),
].filter(({ file }) => existsSync(file))

const mb = (file) => (statSync(file).size / 1024 / 1024).toFixed(2)
const run = (cmd) => execSync(cmd, { stdio: 'inherit', shell: true })
const q = (value) => `"${value}"`
const force = process.argv.includes('--force')

const isDraco = (file) => {
  const buffer = readFileSync(file)
  if (buffer.length < 20 || buffer.readUInt32LE(0) !== 0x46546c67) return false
  const jsonLength = buffer.readUInt32LE(12)
  const json = JSON.parse(buffer.subarray(20, 20 + jsonLength).toString('utf8'))
  return (json.extensionsUsed ?? []).includes('KHR_draco_mesh_compression')
}

if (!files.length) {
  console.error('Tidak ada aset yang ditemukan.')
  process.exit(1)
}

rmSync(TMP_DIR, { recursive: true, force: true })
mkdirSync(TMP_DIR, { recursive: true })

let before = 0
let after = 0

for (const [index, target] of files.entries()) {
  const input = target.file
  const base = path.join(TMP_DIR, `${index}`)
  const joined = `${base}-join.glb`
  const pruned = `${base}-prune.glb`
  const compressed = `${base}-draco.glb`
  const sizeBefore = statSync(input).size
  before += sizeBefore

  console.log(`\n[${index + 1}/${files.length}] ${input} (${mb(input)} MB)`)

  if (!force && isDraco(input)) {
    console.log('  dilewati: sudah memakai Draco (pakai --force untuk kompres ulang)')
    after += sizeBefore
    continue
  }

  let step = input

  if (target.join) {
    run(`${CLI} join ${q(step)} ${q(joined)}`)
    step = joined
  }

  run(`${CLI} prune ${q(step)} ${q(pruned)}`)
  run(`${CLI} draco ${q(pruned)} ${q(compressed)}`)

  copyFileSync(compressed, input)
  externalizeImages(input)
  const sizeAfter = statSync(input).size
  after += sizeAfter
  console.log(
    `  ${(sizeBefore / 1024 / 1024).toFixed(2)} MB -> ` +
    `${(sizeAfter / 1024 / 1024).toFixed(2)} MB`
  )
}

rmSync(TMP_DIR, { recursive: true, force: true })

console.log(
  `\nSelesai: ${(before / 1024 / 1024).toFixed(2)} MB -> ` +
  `${(after / 1024 / 1024).toFixed(2)} MB`
)
