import { Callout } from './FormFields.tsx'

const ROWS = [
  { label: 'City', value: 'Rotterdam, Netherlands' },
  { label: 'Age', value: '24' },
  { label: 'Star sign', value: 'Cancer' },
  { label: 'Usually listens', value: 'Afternoon' },
  { label: 'Joined Spotify', value: 'September 2017' },
]

/**
 * A hand-drawn stand-in for the Wrapped twin card: where each fact sits, numbered to match the
 * fields below. Deliberately plain: no screenshot, no logo, no Spotify styling.
 */
export default function TwinCardExample() {
  return (
    <figure className="cardx">
      <div className="cardx__screen">
        <p className="cardx__title">Your Audio Twin</p>
        <dl className="cardx__rows">
          {ROWS.map((r, i) => (
            <div className="cardx__row" key={r.label}>
              <Callout n={i + 1} />
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
        <span className="stamp cardx__stamp">Example</span>
      </div>
      <figcaption className="cardx__caption">
        Redrawn, not a screenshot, so yours may be laid out differently. Copy these five facts from it, numbered the
        same way below.
      </figcaption>
    </figure>
  )
}
