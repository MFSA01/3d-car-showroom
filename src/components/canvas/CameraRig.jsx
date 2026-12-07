import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { easing } from 'maath'
import { useGarageStore } from '../../store/useGarageStore'

/* Posisi kamera + target untuk tiap kategori fokus. */
const FOCUS = {
  default: { pos: [6.4, 2.8, 7.8], target: [0, 0.62, 0] },
  paint: { pos: [5.0, 2.6, 6.4], target: [0, 0.7, 0] },
  frontBumper: { pos: [2.6, 1.6, 6.8], target: [0, 0.5, 1.6] },
  rearBumper: { pos: [2.6, 1.7, -6.8], target: [0, 0.5, -1.7] },
  sideSkirt: { pos: [6.8, 1.5, 2.2], target: [0.2, 0.42, 0] },
  spoiler: { pos: [3.8, 2.5, -6.8], target: [0, 0.9, -1.6] },
  mirrors: { pos: [5.2, 2.1, 4.0], target: [0.2, 0.75, -0.1] },
  wheels: { pos: [6.4, 1.4, 2.8], target: [0.2, 0.4, 0.2] },
  lights: { pos: [2.6, 1.6, 6.8], target: [0, 0.6, 1.7] },
}

/**
 * Animasi kamera fokus ke bagian yang sedang diedit.
 *
 * Animasi hanya berjalan sekali setiap `activeCategory` berubah, lalu berhenti
 * supaya user bebas meng-orbit. Mulai drag OrbitControls juga membatalkannya.
 */
export default function CameraRig() {
  const activeCategory = useGarageStore((s) => s.activeCategory)
  const controls = useThree((s) => s.controls)
  const camera = useThree((s) => s.camera)

  const animating = useRef(false)
  const tmpPos = useMemo(() => new Vector3(), [])
  const tmpTarget = useMemo(() => new Vector3(), [])

  // Setiap ganti kategori, jalankan animasi menuju fokus baru.
  useEffect(() => {
    animating.current = true
  }, [activeCategory])

  // User mulai meng-orbit -> hentikan animasi agar kamera tidak "melawan".
  useEffect(() => {
    if (!controls) return
    const stop = () => {
      animating.current = false
    }
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])

  useFrame((_, delta) => {
    if (!animating.current) return

    const focus = FOCUS[activeCategory] ?? FOCUS.default
    easing.damp3(camera.position, focus.pos, 0.55, delta)
    if (controls) {
      easing.damp3(controls.target, focus.target, 0.55, delta)
      controls.update()
    }

    // Selesai saat kamera & target sudah dekat tujuannya.
    tmpPos.set(...focus.pos)
    tmpTarget.set(...focus.target)
    const posDone = camera.position.distanceTo(tmpPos) < 0.02
    const tgtDone = !controls || controls.target.distanceTo(tmpTarget) < 0.02
    if (posDone && tgtDone) animating.current = false
  })

  return null
}
