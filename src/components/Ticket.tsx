import type { ReactNode } from 'react'

export type TicketField = { label: string; value?: string }

export type TicketHalf = {
  label: string
  fields: TicketField[]
  /** `blank` prints empty write-in rules instead of values. */
  blank?: boolean
  /** Overrides the ticket serial on this half (e.g. unknown on the twin's side). */
  serial?: string
  /** A rubber-stamp mark across the half: EXAMPLE, PAIRED… */
  stamp?: string
  /** Holes punched through the half: one when posted, two once someone has looked for you. */
  holes?: number
  /** Read out in place of the holes and stamp, e.g. "Status: waiting". */
  markLabel?: string
}

type Props = {
  serial: string
  mine: TicketHalf
  twin: TicketHalf
  /** Slide the twin half in and seat it against the perforation on mount. */
  animateSeat?: boolean
  caption?: ReactNode
  className?: string
}

/**
 * One ticket torn in two: your half on green stock, your twin's on bone stock,
 * joined at a perforation. Both halves carry the same serial.
 */
export default function Ticket({ serial, mine, twin, animateSeat, caption, className }: Props) {
  return (
    <figure className={['ticket', className].filter(Boolean).join(' ')}>
      <div className="ticket__body">
        <Half half={mine} serial={serial} side="mine" />
        <Half half={twin} serial={serial} side="twin" seat={animateSeat} />
      </div>
      {caption ? <figcaption className="ticket__caption">{caption}</figcaption> : null}
    </figure>
  )
}

function Half({
  half,
  serial,
  side,
  seat,
}: {
  half: TicketHalf
  serial: string
  side: 'mine' | 'twin'
  seat?: boolean
}) {
  return (
    <div className={`ticket__half ticket__half--${side}${seat ? ' is-seating' : ''}`}>
      <div className="ticket__head">
        <span className="ticket__label">{half.label}</span>
        <span className="ticket__serial">
          <span className="visually-hidden">Ticket number </span>
          {half.serial ?? serial}
        </span>
      </div>
      <dl className="ticket__fields">
        {half.fields.map((f) => (
          <div className="ticket__field" key={f.label}>
            <dt>{f.label}</dt>
            <dd>
              {half.blank || !f.value ? (
                <span className="ticket__blank">
                  <span className="visually-hidden">not known yet</span>
                </span>
              ) : (
                f.value
              )}
            </dd>
          </div>
        ))}
      </dl>
      {half.holes ? (
        <span className="ticket__holes" aria-hidden="true">
          {Array.from({ length: half.holes }, (_, i) => (
            <span className="ticket__hole" key={i} />
          ))}
        </span>
      ) : null}
      {half.stamp ? (
        <span className="stamp ticket__stamp" aria-hidden={half.markLabel ? true : undefined}>
          {half.stamp}
        </span>
      ) : null}
      {half.markLabel ? <span className="visually-hidden">{half.markLabel}</span> : null}
    </div>
  )
}
