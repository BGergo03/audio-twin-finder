import { Link } from 'react-router-dom'
import { CONTACT_EMAIL, OPERATOR_NAME, PRIVACY_UPDATED_LABEL, SITE_NAME, WIPE_DATE_LABEL } from '../lib/site.ts'

export default function Privacy() {
  const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>

  return (
    <article className="page policy" aria-labelledby="policy-title">
      <h1 id="policy-title" className="page__title">
        Privacy
      </h1>
      <p className="muted">Last updated {PRIVACY_UPDATED_LABEL}.</p>

      <section>
        <h2>Who runs this</h2>
        <p>
          {SITE_NAME} is a hobby project run by {OPERATOR_NAME}, not a company. For anything about your data, email{' '}
          {mail}.
        </p>
      </section>

      <section>
        <h2>What we store</h2>
        <p>Only what you type into the form:</p>
        <ul>
          <li>about you: your city, age and star sign, and if you add them, when you usually listen and when you joined Spotify</li>
          <li>your twin card: the same details about your twin, copied from Wrapped</li>
          <li>the two artists that connect you, and the song, genre or count if you add them</li>
          <li>one contact handle and the platform it’s on</li>
          <li>when you submitted, and a scrambled (hashed) copy of your link’s secret, so only your link can open your entry</li>
        </ul>
        <p>
          We never ask for your name, email, phone number or Spotify login, and we don’t store your IP address. You must
          be 16 or older to use the site.
        </p>
      </section>

      <section>
        <h2>Why, and on what basis</h2>
        <p>
          Only to find your twin and, when both your cards describe each other, show each of you the other’s handle. Your
          details are used on the basis of your consent, which you give by submitting and can take back at any time by
          deleting your entry. The details about your twin are used on the basis of a legitimate interest: they’re only
          used to recognise your twin if they come here too, and they’re never shown to anyone but you. The bot check
          keeps spam out, also a legitimate interest.
        </p>
      </section>

      <section>
        <h2>Who sees it</h2>
        <p>
          Your twin sees your handle, only on a mutual match. Other visitors only see the totals on the front page. The
          person running the site can see the database to keep it working and to handle requests sent by email. Your data
          is never sold, shared or used for anything else.
        </p>
        <p>These services run the site for us and process data on our behalf:</p>
        <ul>
          <li>Supabase stores the database in Frankfurt, Germany, and runs the code that saves your entry.</li>
          <li>
            Cloudflare hosts the site (Cloudflare Workers) and runs the bot check on the form (Turnstile), which sees your IP
            address and some details about your browser.
          </li>
        </ul>
        <p>
          Both are US companies and can process data outside the EU, for example for support or security. Their data
          processing terms cover that with the EU’s standard contractual clauses.
        </p>
      </section>

      <section>
        <h2>In your browser</h2>
        <p>
          We set no cookies. Your ticket links are saved in your browser’s storage so you can find them again, and the
          form keeps a draft until you close the tab. Clearing your browser data removes both.
        </p>
      </section>

      <section>
        <h2>How long</h2>
        <p>
          Until you delete your entry, and never past {WIPE_DATE_LABEL}, when every entry is deleted automatically.
          Backups made by our database host can hold a copy for a short while after that, until they expire.
        </p>
      </section>

      <section>
        <h2>Your rights</h2>
        <p>
          Your link shows everything we store about you, and you can delete it there at any time. To correct something,
          delete your entry and fill in the form again. You can also email us to get a copy, object to how we use your
          data, or ask any question. If you think we got something wrong, you can complain to the data protection
          authority in your country.
        </p>
      </section>

      <section>
        <h2>Lost your link?</h2>
        <p>
          We can’t find your entry by anything but your link, except your handle. Email {mail} with your handle and
          platform, and we’ll ask you to send a message from that account so we know it’s yours. Then we delete your entry
          within a month, usually much sooner.
        </p>
      </section>

      <Link to="/" className="stub stub--green">
        Back to the start
      </Link>
    </article>
  )
}
