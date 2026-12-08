/**
 * Optimasi aset Porsche 911 Turbo S — jalankan sekali per perubahan aset:
 *
 *   npm run optimize:porsche
 *
 * Asli disimpan di assets-src/ (di luar public, tidak ikut ter-build).
 * Pipeline: dedup -> weld -> simplify (~250k tri, error 0.001) ->
 * resize 1024 -> webp -> prune. Hasil menimpa
 * public/models/911/porsche_911_turbo_s.glb.
 */
import { execSync } from 'node:child_process'
import { mkdirSync, existsSync, copyFileSync, statSync, rmSync } from 'node:fs'
import path from 'node:path'

const SRC = 'assets-src/models/911/porsche_911_turbo_s.glb'
const OUT = 'public/models/911/porsche_911_turbo_s.glb'
const TMP_DIR = 'node_modules/.tmp-porsche'

const CLI = 'npx --no-install gltf-transform'
const run = (cmd) => {
  console.log(`\n> ${cmd}`)
  execSync(cmd, { stdio: 'inherit', shell: true })
}
const tmp = (n) => path.join(TMP_DIR, `step${n}.glb`)

const mb = (file) => (statSync(file).size / 1024 / 1024).toFixed(2)

if (!existsSync(SRC)) {
  console.error(`Asli tidak ditemukan: ${SRC}`)
  process.exit(1)
}

mkdirSync(TMP_DIR, { recursive: true })
console.log(`Asli  : ${SRC} (${mb(SRC)} MB)`)

// Salin sumber ke langkah pertama supaya pipeline seragam (step -> step).
copyFileSync(SRC, tmp(0))

run(`${CLI} dedup ${tmp(0)} ${tmp(1)}`)
run(`${CLI} weld ${tmp(1)} ${tmp(2)}`)
run(`${CLI} simplify ${tmp(2)} ${tmp(3)} --ratio 0.46 --error 0.001`)
run(`${CLI} resize ${tmp(3)} ${tmp(4)} --width 1024 --height 1024`)
run(`${CLI} webp ${tmp(4)} ${tmp(5)} --quality 80`)
run(`${CLI} prune ${tmp(5)} ${OUT}`)

console.log(`\nHasil : ${OUT} (${mb(OUT)} MB)`)
run(`${CLI} inspect ${OUT}`)
rmSync(TMP_DIR, { recursive: true, force: true })
