/* eslint-disable react-hooks/set-state-in-effect -- bounds are measured from the mounted 3D clone after layout */
import { useLayoutEffect, useMemo, useState } from 'react'
import { Box3, Box3Helper, Matrix4 } from 'three'

function makeHelper(box, color) {
  const h = new Box3Helper(box, color)
  // Garis tetap kelihatan walau part tertutup bodi mobil.
  h.material.depthTest = false
  h.material.transparent = true
  h.material.opacity = 0.9
  h.renderOrder = 999
  h.raycast = () => {}
  return h
}

/** Bounds semua mesh di bawah `root`, dalam ruang koordinat lokal `root`. */
function localBounds(root) {
  root.updateWorldMatrix(true, true)
  const inv = new Matrix4().copy(root.matrixWorld).invert()
  const box = new Box3()
  const m = new Matrix4()
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return
    const geo = o.geometry
    if (!geo.boundingBox) geo.computeBoundingBox()
    if (!geo.boundingBox) return
    m.multiplyMatrices(inv, o.matrixWorld)
    box.union(geo.boundingBox.clone().applyMatrix4(m))
  })
  return box.isEmpty() ? null : box
}

/**
 * Garis tipis bounding-box untuk part aktif saat debug kalibrasi.
 *
 * Bounds dihitung dalam ruang parent model, lalu helper dirender sebagai
 * sibling model di parent yang sama — jadi ikut transform group tanpa dobel.
 */
export function usePartHelper(clone, highlight, color = 0x22d3ee) {
  const [box, setBox] = useState(null)

  useLayoutEffect(() => {
    if (!highlight || !clone) {
      setBox(null)
      return
    }
    // Gunakan parent (group transform roda) agar bounds konsisten dengan
    // tempat helper dirender.
    const space = clone.parent ?? clone
    setBox(localBounds(space))
  }, [clone, highlight])

  const helper = useMemo(() => (box ? makeHelper(box, color) : null), [box, color])

  useLayoutEffect(
    () => () => {
      helper?.geometry?.dispose?.()
      helper?.material?.dispose?.()
    },
    [helper]
  )

  return helper
}
