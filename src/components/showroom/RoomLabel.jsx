import { useGarageStore } from '../../store/useGarageStore'
import { useShowroomStore } from '../../showroom/useShowroomStore'
import Reveal from '../../showroom/Reveal'

/**
 * Kartu label ruang: nomor, nama mobil, satu baris editorial, spesifikasi,
 * dan tombol menuju workshop. Muncul di jendela scroll tertentu.
 */
export default function RoomLabel({ room, car }) {
  const openWorkshop = useShowroomStore((s) => s.openWorkshop)
  const selectCar = useGarageStore((s) => s.selectCar)
  const selectedCarId = useGarageStore((s) => s.selectedCarId)
  const isActive = selectedCarId === room.carId

  const open = () => {
    if (!isActive) selectCar(room.carId)
    openWorkshop()
  }

  return (
    <Reveal
      from={room.window[0]}
      to={room.window[1]}
      className={`sr-label sr-label-${room.labelPos}`}
    >
      <p className="sr-label-num">
        <span className="sr-red-dot" aria-hidden="true" />
        {room.number}
        <span style={{ color: 'var(--ash)' }}>— {room.origin}</span>
      </p>

      <h2 className="sr-label-title">{car?.name ?? room.carId}</h2>
      <p className="sr-label-origin">{room.tagline}</p>
      <p className="sr-label-line">{room.line}</p>

      <ul className="sr-label-specs">
        {room.specs.map(([label, value]) => (
          <li key={label}>
            <span>{label}</span>
            <span>{value}</span>
          </li>
        ))}
      </ul>

      <p className="sr-label-terms">
        <strong>Kept here.</strong> Every panel, colour and light on this car can be
        changed in the workshop — the room updates as you go.
      </p>

      <button type="button" className="sr-ulink-btn" onClick={open}>
        {isActive ? 'Continue in the workshop' : 'Customise this car'}
      </button>
    </Reveal>
  )
}
