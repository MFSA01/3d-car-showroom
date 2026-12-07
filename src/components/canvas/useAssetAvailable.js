/**
 * Cek ketersediaan aset tanpa request tambahan.
 *
 * Dulu hook ini melakukan HEAD request untuk setiap .glb sebelum memanggil
 * useGLTF, sehingga setiap model butuh dua round-trip dan memicu waterfall.
 * Katalog sekarang dianggap valid; bila file benar-benar hilang, error dari
 * loader akan ditangkap ModelErrorBoundary (fallback prosedural / null).
 *
 * status: 'ready' | 'missing'
 */
export function useAssetAvailable(url) {
  return url ? 'ready' : 'missing'
}
