import { useRef } from 'react'
import Reveal from '../../showroom/Reveal'
import { CTA } from '../../showroom/showroomCopy'
import { useShowroomStore } from '../../showroom/useShowroomStore'
import { exportConfig, readConfigFile, saveScreenshot } from '../../showroom/garageActions'

/**
 * "Take it with you": export JSON, import JSON, dan simpan PNG ruangan.
 * Semua handler memakai aksi yang sama dengan workshop.
 */
export default function TakeItWithYou() {
  const flash = useShowroomStore((s) => s.flash)
  const fileRef = useRef(null)

  const onExport = () => {
    const result = exportConfig()
    flash(result.message, result.ok ? 'ok' : 'err')
  }

  const onScreenshot = () => {
    const result = saveScreenshot()
    flash(result.message, result.ok ? 'ok' : 'err')
  }

  const onFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const result = await readConfigFile(file)
    flash(result.message, result.ok ? 'ok' : 'err')
    e.target.value = ''
  }

  return (
    <Reveal from={0.08} to={0.72} className="sr-cta">
      <h2 className="sr-cta-title">{CTA.title}</h2>
      <p className="sr-cta-intro">{CTA.intro}</p>

      <div className="sr-cta-actions">
        <button type="button" className="sr-btn" onClick={onExport}>
          <span>Export build</span>
        </button>
        <button type="button" className="sr-btn sr-btn-ghost" onClick={() => fileRef.current?.click()}>
          <span>Import build</span>
        </button>
        <button type="button" className="sr-btn sr-btn-ghost" onClick={onScreenshot}>
          <span>Save the room</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={onFile}
        />
      </div>

      <div className="sr-cta-next">
        <h3>What travels with the file</h3>
        <ol>
          {CTA.steps.map((step, i) => (
            <li key={step}>
              <span className="num">{String(i + 1).padStart(2, '0')}</span>
              <p>{step}</p>
            </li>
          ))}
        </ol>
      </div>

      <p className="sr-label-terms" style={{ marginTop: 22 }}>
        <strong>No account.</strong> Nothing leaves this browser unless you download it.
      </p>
    </Reveal>
  )
}
