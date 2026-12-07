import { useEffect, useRef, useState } from 'react'
import { Leva, useControls, folder, button } from 'leva'
import {
  useGarageStore,
  getCarById,
  getEquippedPart,
  resolveTransform,
} from '../../store/useGarageStore'

const RAD = Math.PI / 180
const toDeg = (v) => Math.round((v / RAD) * 10) / 10
const r3 = (v) => Math.round(v * 1000) / 1000
const near = (a, b) => Math.abs(a - b) < 1e-4

/** Snippet objek siap tempel ke array parts di carCatalog.json. */
function buildSnippet(part, v) {
  return JSON.stringify(
    {
      id: part.id,
      name: part.name,
      url: part.url ?? null,
      position: [r3(v.x), r3(v.y), r3(v.z)],
      // carCatalog memakai radian, slider memakai derajat
      rotation: [r3(v.rx * RAD), r3(v.ry * RAD), r3(v.rz * RAD)],
      scale: [r3(v.sx), r3(v.sy), r3(v.sz)],
    },
    null,
    2
  )
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fallback kalau Clipboard API diblokir (http / izin browser)
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    let ok
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    document.body.removeChild(ta)
    return ok
  }
}

function CalibrationControls({ car, slot }) {
  const equippedParts = useGarageStore((s) => s.equippedParts)
  const partTransforms = useGarageStore((s) => s.partTransforms)
  const setPartTransform = useGarageStore((s) => s.setPartTransform)
  const resetPartTransform = useGarageStore((s) => s.resetPartTransform)

  const part = getEquippedPart(car, slot, equippedParts)
  const t = resolveTransform(part, partTransforms)
  const [copied, setCopied] = useState(false)
  const valuesRef = useRef(null)
  const resetRef = useRef(null)

  const [values, set] = useControls(`Kalibrasi · ${slot} · ${part?.id ?? '-'}`, () => ({
    target: { value: part?.url || part?.id || '-', editable: false },
    posisi: folder(
      {
        x: { value: t.position[0], step: 0.01, min: -6, max: 6 },
        y: { value: t.position[1], step: 0.01, min: -6, max: 6 },
        z: { value: t.position[2], step: 0.01, min: -6, max: 6 },
      },
      { collapsed: false }
    ),
    rotasi: folder(
      {
        rx: { value: toDeg(t.rotation[0]), step: 1, min: -180, max: 180 },
        ry: { value: toDeg(t.rotation[1]), step: 1, min: -180, max: 180 },
        rz: { value: toDeg(t.rotation[2]), step: 1, min: -180, max: 180 },
      },
      { collapsed: true }
    ),
    skala: folder(
      {
        sx: { value: t.scale[0], step: 0.01, min: 0.05, max: 5 },
        sy: { value: t.scale[1], step: 0.01, min: 0.05, max: 5 },
        sz: { value: t.scale[2], step: 0.01, min: 0.05, max: 5 },
      },
      { collapsed: true }
    ),
    'Copy untuk carCatalog.json': button(() => {
      const v = valuesRef.current
      if (!part?.id || !v) return
      copyText(buildSnippet(part, v)).then((ok) => {
        setCopied(ok)
        if (ok) setTimeout(() => setCopied(false), 1800)
      })
    }),
    'Reset ke katalog': button(() => resetRef.current?.()),
  }))

  useEffect(() => {
    valuesRef.current = values
  }, [values])

  // Leva's setter only exists after useControls; keep it behind a ref so the
  // schema button above can be declared without referencing it early.
  useEffect(() => {
    resetRef.current = () => {
      if (!part?.id) return
      resetPartTransform(part.id)
      // Nilai Leva disimpan global per folder, jadi set eksplisit ke nilai katalog.
      set({
        x: part.position?.[0] ?? 0,
        y: part.position?.[1] ?? 0,
        z: part.position?.[2] ?? 0,
        rx: toDeg(part.rotation?.[0] ?? 0),
        ry: toDeg(part.rotation?.[1] ?? 0),
        rz: toDeg(part.rotation?.[2] ?? 0),
        sx: part.scale?.[0] ?? 1,
        sy: part.scale?.[1] ?? 1,
        sz: part.scale?.[2] ?? 1,
      })
    }
  }, [part, resetPartTransform, set])

  // Tulis ke store hanya saat nilai berbeda dari transform efektif,
  // supaya membuka panel tidak membuat override kosong.
  useEffect(() => {
    if (!part?.id) return
    const same =
      near(values.x, t.position[0]) &&
      near(values.y, t.position[1]) &&
      near(values.z, t.position[2]) &&
      near(values.rx * RAD, t.rotation[0]) &&
      near(values.ry * RAD, t.rotation[1]) &&
      near(values.rz * RAD, t.rotation[2]) &&
      near(values.sx, t.scale[0]) &&
      near(values.sy, t.scale[1]) &&
      near(values.sz, t.scale[2])
    if (same) return

    setPartTransform(part.id, {
      position: [values.x, values.y, values.z],
      rotation: [values.rx * RAD, values.ry * RAD, values.rz * RAD],
      scale: [values.sx, values.sy, values.sz],
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values.x, values.y, values.z, values.rx, values.ry, values.rz, values.sx, values.sy, values.sz])

  return copied ? (
    <div className="pointer-events-none fixed left-1/2 top-24 z-[1000] -translate-x-1/2 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 backdrop-blur">
      ✓ Koordinat tersalin (rotation = radian)
    </div>
  ) : null
}

/** Panel kalibrasi; hanya aktif saat debugCalibration menyala. */
export default function CalibrationPanel() {
  const debugCalibration = useGarageStore((s) => s.debugCalibration)
  const selectedCarId = useGarageStore((s) => s.selectedCarId)
  const activeCategory = useGarageStore((s) => s.activeCategory)
  const equippedParts = useGarageStore((s) => s.equippedParts)

  const car = getCarById(selectedCarId)
  const slots = Object.keys(car?.parts ?? {})
  const slot = slots.includes(activeCategory) ? activeCategory : null
  const partId = slot ? equippedParts[slot] : null

  return (
    <>
      <Leva
        hidden={!debugCalibration}
        collapsed={false}
        titleBar={{ title: 'Kalibrasi Part' }}
      />

      {debugCalibration && slot && partId && (
        <CalibrationControls
          key={`${car?.id}:${slot}:${partId}`}
          car={car}
          slot={slot}
        />
      )}

      {debugCalibration && !slot && (
        <div className="pointer-events-none fixed right-4 top-14 z-[60] max-w-[280px] rounded-xl border border-white/10 bg-black/70 p-3 text-xs text-zinc-300 backdrop-blur">
          Pilih kategori part dulu (Spoiler, Velg, Bumper, …) untuk mengkalibrasi
          posisi aset .glb.
        </div>
      )}

      {debugCalibration && slot && !partId && (
        <div className="pointer-events-none fixed right-4 top-14 z-[60] max-w-[280px] rounded-xl border border-white/10 bg-black/70 p-3 text-xs text-zinc-300 backdrop-blur">
          Slot <span className="text-zinc-100">{slot}</span> kosong. Pilih varian part
          dulu di panel bawah.
        </div>
      )}
    </>
  )
}
