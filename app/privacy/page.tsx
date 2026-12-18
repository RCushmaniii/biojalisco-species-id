import { PublicNav } from '@/components/public-nav';
import { SiteFooter } from '@/components/site-footer';

export const metadata = {
  title: 'Privacy Policy',
  description: 'Privacy policy for the BioJalisco Species Identifier platform.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <>
      <PublicNav />

      <div className="legal-page">
        <div className="legal-content">
          <h1>Privacy Policy</h1>
          <p className="legal-effective">Effective: December 18, 2026</p>

          <p>
            This policy describes how BioJalisco Species Identifier (&ldquo;the Platform&rdquo;),
            operated by CushLabs AI Services, collects, uses, and protects your information.
          </p>

          <h2>1. Information We Collect</h2>

          <h3>Account Information</h3>
          <p>
            When you sign in via Clerk, we receive your user ID and authentication status. We do not
            store passwords -- authentication is handled entirely by Clerk. See{' '}
            <a href="https://clerk.com/privacy" target="_blank" rel="noopener noreferrer" className="gbif-link">
              Clerk&apos;s privacy policy
            </a>{' '}
            for details on their data handling.
          </p>

          <h3>Observation Data</h3>
          <p>When you identify a species, the following data is collected and stored:</p>
          <ul>
            <li><strong>Photos</strong> -- Resized, re-encoded, and stored in private Vercel Blob storage. Re-encoding removes metadata embedded in the file, such as GPS tags</li>
            <li><strong>Location</strong> -- Latitude and longitude from your device (when you grant location permission), from the photo&apos;s own metadata, or from a place name you type in. We also store the place name and elevation derived from those coordinates</li>
            <li><strong>Photo details</strong> -- The date the photo was taken and the camera make and model, when the photo carries them</li>
            <li><strong>Field notes</strong> -- Any habitat or environment notes you add, up to 500 characters</li>
            <li><strong>Identification results</strong> -- Species name, taxonomy, ecology, conservation status, and other structured data returned by the pipeline</li>
            <li><strong>Review record</strong> -- Whether a reviewer approved or rejected the observation, any correction they made, and their notes</li>
            <li><strong>Timestamps</strong> -- When the observation was created</li>
          </ul>

          <h3>Review and Publication</h3>
          <p>
            Every new observation starts as pending and is visible to you and to the Platform&apos;s
            reviewers. If a reviewer approves it, the observation is published in the public
            gallery, where anyone can see the photo, the identification, the place name and
            coordinates, the elevation, the date and camera details, and your field notes. Your name
            and email address are not shown. Do not submit an observation you are not willing to
            have published.
          </p>

          <h3>Automatically Collected</h3>
          <p>
            Standard web server logs (IP address, browser type, request timestamps) are collected
            by our hosting provider (Vercel) for security and performance monitoring.
          </p>
          <p>
            To limit abuse, we count requests in our own database: identifications are counted against
            your user ID over a 15-minute window, and image requests against your IP address over a
            60-second window. The user ID or IP address is stored only as a keyed one-way hash, and
            the key is not kept in the database. A counter is removed once its window has passed,
            the next time any request is counted.
          </p>
          <p>
            When something fails, an error report is sent to Sentry so we can fix it. Reports
            contain technical details about the failure. They are configured not to include your IP
            address, your user ID, or the contents of requests such as photos. We do not record
            sessions.
          </p>

          <h2>2. How We Use Your Information</h2>
          <ul>
            <li><strong>Species identification</strong> -- Your photo, coordinates, place name, elevation, and field notes are sent to OpenAI (GPT-4o) for analysis</li>
            <li><strong>Regional context</strong> -- Your coordinates are sent to iNaturalist for a list of species recorded nearby, to OpenStreetMap Nominatim for the place name, and to Open-Meteo for the elevation. A place name you type in is sent to OpenStreetMap Nominatim to find its coordinates</li>
            <li><strong>Data enrichment</strong> -- Scientific names are sent to GBIF and EncicloVida (CONABIO) for taxonomy verification and conservation data</li>
            <li><strong>Observation storage</strong> -- Your data is stored so you can review past identifications, and so reviewers can verify them</li>
            <li><strong>Public gallery</strong> -- Approved observations are published, as described above</li>
            <li><strong>Platform improvement</strong> -- Anonymized, aggregated usage data may be used to improve identification accuracy</li>
          </ul>

          <h2>3. Third-Party Data Sharing</h2>
          <p>Your data is shared with the following services as part of the identification pipeline:</p>

          <table className="legal-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Data Shared</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <a href="https://openai.com/policies/privacy-policy/" target="_blank" rel="noopener noreferrer" className="gbif-link">OpenAI</a>
                </td>
                <td>Photo, coordinates, place name, elevation, field notes</td>
                <td>AI species identification</td>
              </tr>
              <tr>
                <td>iNaturalist</td>
                <td>Coordinates</td>
                <td>Regional species context</td>
              </tr>
              <tr>
                <td>
                  <a href="https://osmfoundation.org/wiki/Privacy_Policy" target="_blank" rel="noopener noreferrer" className="gbif-link">OpenStreetMap Nominatim</a>
                </td>
                <td>Coordinates, place names you search for</td>
                <td>Converting between coordinates and place names</td>
              </tr>
              <tr>
                <td>
                  <a href="https://open-meteo.com/en/terms" target="_blank" rel="noopener noreferrer" className="gbif-link">Open-Meteo</a>
                </td>
                <td>Coordinates</td>
                <td>Elevation lookup</td>
              </tr>
              <tr>
                <td>GBIF</td>
                <td>Scientific name</td>
                <td>Taxonomy verification</td>
              </tr>
              <tr>
                <td>EncicloVida (CONABIO)</td>
                <td>Scientific name</td>
                <td>Mexico-specific conservation data</td>
              </tr>
              <tr>
                <td>
                  <a href="https://clerk.com/legal/privacy" target="_blank" rel="noopener noreferrer" className="gbif-link">Clerk</a>
                </td>
                <td>Account details, authentication tokens</td>
                <td>User authentication</td>
              </tr>
              <tr>
                <td>
                  <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer" className="gbif-link">Vercel</a>
                </td>
                <td>Application data, photos, server logs</td>
                <td>Hosting and photo storage</td>
              </tr>
              <tr>
                <td>
                  <a href="https://neon.com/privacy-policy" target="_blank" rel="noopener noreferrer" className="gbif-link">Neon</a>
                </td>
                <td>Observation records; a keyed one-way hash of your user ID or IP address, as short-lived request counters</td>
                <td>Database and rate limiting</td>
              </tr>
              <tr>
                <td>
                  <a href="https://sentry.io/privacy/" target="_blank" rel="noopener noreferrer" className="gbif-link">Sentry</a>
                </td>
                <td>Technical error reports</td>
                <td>Error monitoring</td>
              </tr>
            </tbody>
          </table>

          <p>We do not sell your data to third parties. We do not use your data for advertising.</p>

          <h2>4. Data Storage and Security</h2>
          <ul>
            <li>Observation data is stored in Neon Postgres (encrypted at rest)</li>
            <li>Photos are stored in private Vercel Blob storage and served through the Platform</li>
            <li>API keys for the services above are kept on the server</li>
            <li>All connections use HTTPS</li>
            <li>Pending and rejected observations are visible only to you and to reviewers. Approved observations are public</li>
            <li>A photo&apos;s address is long and random but is not protected by a password: anyone who has the link to a photo can view it</li>
          </ul>
          <p>No system is completely secure, and we cannot guarantee the security of your data.</p>

          <h2>5. Data Retention</h2>
          <p>
            Your observation data is retained for as long as your account is active. You can delete
            individual observations at any time through the Platform, including ones that have been
            published. When an observation is deleted, the associated image is also removed from
            storage. A rate-limit counter expires 30 minutes after an identification request or 2
            minutes after an image request, and is deleted the next time the Platform counts any
            request after that. There is no scheduled clean-up, so if the Platform receives no
            requests, the last counters remain until the next request arrives.
          </p>

          <h2>6. Your Rights</h2>
          <p>You have the right to:</p>
          <ul>
            <li><strong>Access</strong> -- View all your stored observations through the dashboard</li>
            <li><strong>Delete</strong> -- Remove any observation and its associated image</li>
            <li><strong>Location control</strong> -- Deny GPS permission; identification still works without it</li>
            <li><strong>Account deletion</strong> -- Contact us to request full account and data deletion</li>
          </ul>

          <h2>7. GPS and Location Data</h2>
          <p>
            Location access is requested via your browser&apos;s Geolocation API. You can deny this
            permission at any time. GPS data is used solely to improve identification accuracy via
            regional species filtering. Location data is stored only as part of observation records
            you explicitly create.
          </p>

          <h2>8. Cookies and Local Storage</h2>
          <p>
            The Platform uses minimal client-side storage: a language preference and theme preference
            in localStorage. If you install the app, your browser also keeps a local copy of pages
            you have visited so they load faster. Clerk uses cookies for session management. We do
            not use tracking cookies or analytics platforms. Sentry, described above, receives error
            reports only.
          </p>

          <h2>9. Children</h2>
          <p>
            The Platform is not directed at children under 13. We do not knowingly collect information
            from children under 13.
          </p>

          <h2>10. Changes to This Policy</h2>
          <p>
            We may update this policy as the Platform evolves. Material changes will be communicated
            to registered users. Continued use after changes constitutes acceptance.
          </p>

          <h2>11. Contact</h2>
          <p>
            For privacy questions or data requests, contact us at{' '}
            <a href="mailto:info@cushlabs.ai" className="gbif-link">info@cushlabs.ai</a>.
          </p>
        </div>
      </div>

      <SiteFooter />
    </>
  );
}
