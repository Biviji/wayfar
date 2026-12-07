import Link from "next/link";
import { LegalTable } from "../ui/LegalPage";
import { KEEP, DEMO_NOTICE, LEGAL_UPDATED, OPERATOR } from "../model/operator";
import type { LegalDoc } from "../model/types";

const mail = (to: string) => <a href={`mailto:${to}`}>{to}</a>;

/**
 * The privacy policy, written from what the system does. When the system changes (a new
 * provider, a new kind of data, a different retention), change this text in the same PR.
 */
export const PRIVACY: LegalDoc = {
  title: "Privacy policy",
  updated: LEGAL_UPDATED,
  notice: DEMO_NOTICE,
  short: [
    "We collect what Wayfar needs to plan your trips and check entry rules for your passport.",
    "Your passport details and the documents you upload are private: companions and other travellers never see them. Files are checked for viruses and encrypted before they're stored, and a trip's documents are deleted the day after it ends.",
    "No ads, no analytics, no tracking cookies, and we never sell your data.",
    <>
      In <Link href="/settings">Settings</Link> you can download everything in your account or
      delete it, at any time.
    </>,
  ],
  sections: [
    {
      id: "who",
      title: "1. Who we are",
      body: (
        <>
          <p>
            Wayfar is run by <b>{OPERATOR.name}</b>, an individual based in Malaysia
            (&quot;we&quot;, &quot;us&quot;). We decide how your personal data is used: we are the
            data user under Malaysia&apos;s Personal Data Protection Act 2010 (PDPA) and the
            controller under the EU and UK GDPR.
          </p>
          <ul>
            <li>Email: {mail(OPERATOR.privacyEmail)}</li>
            <li>Post: {OPERATOR.address}</li>
          </ul>
        </>
      ),
    },
    {
      id: "collect",
      title: "2. What we collect",
      body: (
        <>
          <LegalTable
            head={["Category", "What", "Where it comes from"]}
            rows={[
              [
                "Account",
                "Name, email, password (kept only as an Argon2 hash, never readable), your Google account ID if you sign in with Google, when you accepted the terms, and whether you want product news by email",
                "You, and Google if you use it",
              ],
              [
                "Travel profile",
                "Citizenships and passport expiry date; if you add them, date of birth, country of residence, home airport and currency",
                "You",
              ],
              [
                "Documents you upload",
                "Passport scans, visas, tickets, bookings, insurance and other files you add to a trip. They may show your passport number, photo and signature",
                "You",
              ],
              [
                "Trips",
                "Destinations, dates, the day-by-day plan and places, bookings (flights, stays, tickets), journal notes and photos, cover photos",
                "You, and companions you let edit",
              ],
              [
                "Companions",
                "The email address of each person you invite and the access you give them",
                "You",
              ],
              [
                "Profile and social",
                "Username, profile photo, bio, location, the trips you publish, followers and who you follow, likes, comments and saved destinations",
                "You and other travellers",
              ],
              [
                "Place searches",
                "What you type when you search for a place, and the points you pick on the map",
                "You",
              ],
              [
                "Technical",
                "Your IP address, browser and the pages and requests your browser makes, in our server logs; a log of who opened, added or deleted a stored file (account and file ids only); error reports with no personal data in them (section 5)",
                "Your device, automatically",
              ],
              ["Support", "The emails you send us", "You"],
            ]}
          />
          <p>
            We treat citizenship, passport details and uploaded documents as sensitive. We use them
            only to check entry rules and to keep your documents for your trips, never for
            marketing. Photos are saved again without their hidden data (such as GPS location)
            before they&apos;re stored. We don&apos;t use photos for facial recognition or any
            biometric purpose. We don&apos;t keep your IP address in our database.
          </p>
          <p>
            When you invite a companion, we use their email only to send the invitation and, if they
            join, to give them access to that trip. Please tell people before you invite them.
          </p>
        </>
      ),
    },
    {
      id: "use",
      title: "3. How we use it and why",
      body: (
        <>
          <p>
            In Malaysia we use your data with the consent you give when you sign up, and where it is
            needed to provide the service you asked for. Under the GDPR and UK GDPR the legal basis
            for each use is:
          </p>
          <LegalTable
            head={["Purpose", "Legal basis (GDPR / UK GDPR)"]}
            rows={[
              ["Run your account, trips, journal and documents", "Contract"],
              ["Check visa and entry rules for your passport and dates", "Contract"],
              [
                "Send the emails the service needs: verification codes, password reset links, trip invitations, a notice when your password changes, and when a trip is handed to you",
                "Contract",
              ],
              ["Share trips with the companions you invite", "Contract, at your request"],
              [
                "Show your public profile and published trips to other travellers",
                "Contract, at your request",
              ],
              [
                "Keep Wayfar secure: scan uploads for viruses, limit repeated log-in attempts, keep server logs and error reports",
                "Legitimate interests",
              ],
              [
                "Send product news by email, only if you turn it on in Settings",
                "Consent, which you can withdraw at any time",
              ],
              ["Comply with the law and answer lawful requests", "Legal obligation"],
            ]}
          />
          <p>
            Where we rely on consent, you can withdraw it at any time in Settings or by emailing us.
            This doesn&apos;t affect what happened before.
          </p>
        </>
      ),
    },
    {
      id: "visa",
      title: "4. Visa results",
      body: (
        <p>
          Visa results are worked out automatically from our dataset of visa rules and the
          citizenship and dates you give us. They are information to help you plan, not a decision
          about you. We don&apos;t make decisions with legal or similarly significant effects about
          you by automated means, and we don&apos;t build profiles of you from your nationality.
        </p>
      ),
    },
    {
      id: "share",
      title: "5. Who we share it with",
      body: (
        <>
          <p>
            <b>Service providers</b> who run parts of Wayfar for us, on our instructions and under
            data processing terms:
          </p>
          <ul>
            <li>
              <b>Hetzner Online GmbH</b> (Germany): the servers, the database, the file storage and
              the backups. Everything Wayfar stores is kept there.
            </li>
            <li>
              <b>Resend</b> (USA): sends our emails, so it receives your email address and the email
              itself.
            </li>
            <li>
              <b>Sentry</b> (Functional Software, Inc., USA; reports stored in the EU): error
              reports, so we can fix crashes. Before a report leaves your browser or our server we
              remove names, email addresses, IP addresses, cookies, what you typed and links that
              carry codes. Reports from your browser go through our own site, so Sentry doesn&apos;t
              see your IP address.
            </li>
            <li>
              <b>MapTiler AG</b> (Switzerland): map images and place search. Your browser gets them
              through our server, so MapTiler doesn&apos;t see your IP address. It receives the map
              area shown and the text you search for.
            </li>
            <li>
              <b>Google</b>, only if you choose to sign in with Google. Google then acts under its
              own terms and privacy policy.
            </li>
          </ul>
          <p>Virus scanning runs on our own server: your files aren&apos;t sent to anyone.</p>
          <p>
            <b>Companions</b> you invite see that trip&apos;s plan, places and bookings, and can
            change them if you let them edit. They never see your travel profile, passport details
            or the documents you upload.
          </p>
          <p>
            <b>Other travellers</b> see your public profile and the trips you publish. Private and
            draft trips are never shown.
          </p>
          <p>
            <b>Authorities</b>, when the law requires it, to protect someone&apos;s safety, or to
            defend legal claims. <b>A successor</b>, if Wayfar is passed to someone else, who must
            keep protecting your data under this policy; we&apos;ll tell you first.
          </p>
          <p>We don&apos;t sell your personal data, and we don&apos;t show ads.</p>
        </>
      ),
    },
    {
      id: "transfers",
      title: "6. International transfers",
      body: (
        <p>
          We run Wayfar from Malaysia and store your data in Germany, in the European Union. The
          EU&apos;s data protection law is at least as strong as the PDPA, which allows this
          transfer. Resend and Sentry are US companies: transfers to them are covered by the EU
          Standard Contractual Clauses (and, where the company takes part, the EU-US Data Privacy
          Framework). Switzerland, where MapTiler is, is recognised by the EU and the UK as
          protecting personal data adequately.
        </p>
      ),
    },
    {
      id: "keep",
      title: "7. How long we keep it",
      body: (
        <>
          <LegalTable
            head={["Data", "How long"]}
            rows={[
              [
                "Account, travel profile, trips, journal and photos",
                "Until you delete them, or your account. Deleting your account removes them straight away",
              ],
              [
                "Documents you upload to a trip (passport, visa, tickets)",
                "Until the day after the trip's end date, when they're deleted automatically. We email you two days before the trip ends so you can download them. Trips without dates keep them until you delete them",
              ],
              [
                "Trips you shared with companions",
                "When you delete your account, the trip passes to a companion (the first who can edit, otherwise the first who can view), without your documents, journal and cover photo",
              ],
              [
                "Backups",
                `The database is backed up every night, encrypted. Each backup is deleted after ${KEEP.backupDays} days, and an older copy of a deleted or replaced file is kept ${KEEP.fileVersionsDays} days. So deleted data is gone from everywhere within ${KEEP.backupDays} days`,
              ],
              [
                "Login sessions",
                `${KEEP.sessionHours} hours, or ${KEEP.sessionDaysRemember} days with "Keep me logged in". Logging out ends one at once`,
              ],
              [
                "Verification codes and reset links",
                `${KEEP.codeMinutes} minutes (codes) and ${KEEP.resetMinutes} minutes (reset links), then deleted`,
              ],
              [
                "Emails we send you",
                `The text is deleted as soon as the email is delivered. Who it went to and its subject are kept ${KEEP.emailRecordDays} days, to answer questions about delivery`,
              ],
              [
                "Server logs and the file access log",
                "Overwritten automatically as newer logs come in, usually within a few weeks",
              ],
              ["Error reports", `Up to ${KEEP.errorReportDays} days`],
              ["Support emails", "Up to 2 years after the conversation ends"],
            ]}
          />
          <p>We may keep something longer only where the law requires it.</p>
        </>
      ),
    },
    {
      id: "protect",
      title: "8. How we protect it",
      body: (
        <>
          <ul>
            <li>Every connection is encrypted (HTTPS only).</li>
            <li>
              Uploaded files are checked for viruses, images are saved again without hidden data,
              and every file is encrypted (AES-256) with a key kept apart from the storage.
            </li>
            <li>
              Passwords are stored only as Argon2 hashes. After repeated failed attempts, log-in is
              paused, and the number of attempts from one address is limited.
            </li>
            <li>
              Backups are encrypted with a key that is not kept on the server, so even someone who
              got into the server couldn&apos;t read them.
            </li>
            <li>Only we have access to the servers, and only to run and fix Wayfar.</li>
          </ul>
          <p>
            If a data breach is likely to put you at risk, we will tell the Personal Data Protection
            Commissioner (and, where the GDPR applies, the supervisory authority) within 72 hours of
            finding out, and tell you without undue delay.
          </p>
        </>
      ),
    },
    {
      id: "rights",
      title: "9. Your rights",
      body: (
        <>
          <p>Depending on where you live, you can ask us to:</p>
          <ul>
            <li>give you access to your data and a copy in a portable format</li>
            <li>correct data that is wrong or incomplete</li>
            <li>delete your data</li>
            <li>restrict or object to how we use it, including for direct marketing</li>
            <li>withdraw consent at any time</li>
          </ul>
          <h3>Malaysia</h3>
          <p>
            Under the PDPA you can access and correct your data, withdraw consent, prevent
            processing likely to cause damage or distress, stop direct marketing and ask for data
            portability. We answer access and correction requests within 21 days.
          </p>
          <h3>European Economic Area and United Kingdom</h3>
          <p>
            You have the rights listed above under the GDPR and UK GDPR. We reply within one month,
            which we may extend by two months for complex requests.
          </p>
          <p>
            The quickest way is <Link href="/settings">Settings</Link>: <b>Download your data</b>{" "}
            gives you a ZIP of everything in your account (trips, plans, bookings, journal,
            documents, photos, saved places, comments), and <b>Delete account</b> removes it. For
            anything else, email {mail(OPERATOR.privacyEmail)}. We may need to confirm it&apos;s you
            first.
          </p>
        </>
      ),
    },
    {
      id: "children",
      title: "10. Children",
      body: (
        <p>
          Wayfar is not meant for anyone under 16, and we don&apos;t knowingly collect data from
          children under 16. If you think a child has given us data, tell us and we will delete it.
        </p>
      ),
    },
    {
      id: "cookies",
      title: "11. Cookies",
      body: (
        <p>
          We only use what&apos;s needed to run Wayfar: a cookie that keeps you logged in, one that
          protects sign-in with Google, and a few settings kept in your browser. No analytics,
          advertising or tracking cookies. See the <Link href="/cookies">Cookie policy</Link>.
        </p>
      ),
    },
    {
      id: "changes",
      title: "12. Changes to this policy",
      body: (
        <p>
          If we make important changes, we&apos;ll tell you by email or in the app before they take
          effect. The date at the top shows when this policy last changed.
        </p>
      ),
    },
    {
      id: "contact",
      title: "13. Contact and complaints",
      body: (
        <>
          <p>
            Write to {mail(OPERATOR.privacyEmail)} or {OPERATOR.address}. If you&apos;re not happy
            with our answer, you can complain to a data protection authority:
          </p>
          <ul>
            <li>
              Malaysia: the Personal Data Protection Commissioner (Jabatan Perlindungan Data
              Peribadi)
            </li>
            <li>EU: the supervisory authority in your country</li>
            <li>UK: the Information Commissioner&apos;s Office (ICO)</li>
          </ul>
        </>
      ),
    },
  ],
};
