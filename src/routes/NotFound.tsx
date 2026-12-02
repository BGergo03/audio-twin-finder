import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="page">
      <h1 className="page__title">Nothing here</h1>
      <p className="muted">This page doesn’t exist.</p>
      <Link to="/" className="stub stub--green">
        Back to the start
      </Link>
    </section>
  )
}
