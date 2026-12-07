import { useGLTF } from '@react-three/drei'

/**
 * Arahkan decoder Draco ke folder lokal public/draco (sudah disalin dari
 * node_modules/three). Dipanggil sekali di entry, sebelum model Draco dimuat.
 */
export function configureGltfLoader() {
  useGLTF.setDecoderPath('/draco/')
}
