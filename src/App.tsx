import { Link, Route, Routes } from 'react-router-dom'
import { GITHUB_URL, SITE_NAME } from './lib/site.ts'
import Find from './routes/Find.tsx'
import Landing from './routes/Landing.tsx'
import NotFound from './routes/NotFound.tsx'
import Privacy from './routes/Privacy.tsx'
import Status from './routes/Status.tsx'

export default function App() {
  return (
    <div className="shell">
      <header className="site-header">
        <Link to="/" className="wordmark">
          {SITE_NAME}
        </Link>
      </header>
      <main className="content">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/find" element={<Find />} />
          <Route path="/t/:token" element={<Status />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <p>
          Not affiliated with or endorsed by Spotify. Spotify and Spotify Wrapped are trademarks of Spotify AB. No
          accounts, and no cookies of our own.
        </p>
        <p>
          City data from{' '}
          <a href="https://www.geonames.org/" rel="noopener">
            GeoNames
          </a>
          , licensed{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener">
            CC BY 4.0
          </a>
          .{' '}
          <Link to="/privacy">Privacy</Link>
          {' · '}
          <a href={GITHUB_URL} rel="noopener">
            Source on GitHub
          </a>
        </p>
      </footer>
    </div>
  )
}
