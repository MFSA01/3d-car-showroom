import Reveal from '../../showroom/Reveal'
import { TERMS } from '../../showroom/showroomCopy'

const [first, second] = TERMS.title

/**
 * "How it is built": enam catatan tentang sistem build, dengan judul serif
 * besar dan grid hairline — bahasa visual yang sama dengan referensi.
 */
export default function Terms() {
  return (
    <Reveal from={0.08} to={0.84} className="sr-terms">
      <h2 className="sr-terms-title">
        {first}
        <br />
        {second}
      </h2>
      <p className="sr-terms-intro">{TERMS.intro}</p>

      <div className="sr-terms-grid">
        {TERMS.items.map((item) => (
          <div className="sr-term" key={item.heading}>
            <h3>{item.heading}</h3>
            <p>{item.body}</p>
          </div>
        ))}
      </div>
    </Reveal>
  )
}
