import carCatalog from '../../data/carCatalog.json'
import { FOOTER } from '../../showroom/showroomCopy'
import { scrollToTop } from '../../showroom/scrollApi'

/** Footer: tanda penutup + tiga kolom informasi + kredit model. */
export default function Footer() {
  const credits = carCatalog.map((c) => c.credits).filter(Boolean)

  return (
    <footer className="sr-foot">
      <p className="sr-foot-line">
        {FOOTER.line[0]}
        <br />
        {FOOTER.line[1]}
        <br />
        {FOOTER.line[2]}
      </p>

      <div className="sr-foot-cols">
        {FOOTER.columns.map((col) => (
          <div key={col.heading}>
            <h3>{col.heading}</h3>
            <p>{col.body}</p>
          </div>
        ))}
      </div>

      <p className="sr-foot-small">
        Night Garage — a private collection ·{' '}
        <button
          type="button"
          className="sr-ulink"
          style={{ fontSize: 'inherit', padding: 0 }}
          onClick={scrollToTop}
        >
          Back to the hall
        </button>
      </p>

      {credits.length > 0 && (
        <p className="sr-foot-credits">
          Models: {credits.map((c, i) => (
            <span key={`${c.model}-${i}`}>
              {i > 0 ? ' · ' : ''}
              <a href={c.url} target="_blank" rel="noreferrer">
                {c.model}
              </a>{' '}
              by {c.author} ({c.license})
            </span>
          ))}
        </p>
      )}
    </footer>
  )
}
