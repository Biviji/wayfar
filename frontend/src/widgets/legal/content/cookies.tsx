import Link from "next/link";
import { LegalTable } from "../ui/LegalPage";
import { KEEP, LEGAL_UPDATED, OPERATOR } from "../model/operator";
import type { LegalDoc } from "../model/types";

/** The cookie policy: every cookie and browser storage Wayfar sets (keep it in step). */
export const COOKIES: LegalDoc = {
  title: "Cookie policy",
  updated: LEGAL_UPDATED,
  short: [
    "Necessary cookies keep you logged in and the app secure. They are always on.",
    "We don't use preference, analytics, advertising or tracking cookies.",
    "Maps and error reports go through our own site, so no other company sets anything in your browser.",
  ],
  sections: [
    {
      id: "what",
      title: "1. What cookies are",
      body: (
        <p>
          Cookies are small files a website stores in your browser. Websites also use similar
          technologies such as local storage. In this policy, &quot;cookies&quot; covers all of
          them.
        </p>
      ),
    },
    {
      id: "list",
      title: "2. Cookies we use",
      body: (
        <>
          <LegalTable
            head={["Name", "Type", "What it does", "How long"]}
            rows={[
              [
                <code key="s">wayfar_session</code>,
                "Necessary",
                "Keeps you logged in. It holds a random code, not your details",
                `Until you close the browser (the session itself ends after ${KEEP.sessionHours} hours), or ${KEEP.sessionDaysRemember} days with "Keep me logged in". Removed when you log out`,
              ],
              [
                <code key="o">wayfar_oauth</code>,
                "Necessary",
                "Protects sign-in with Google from forged requests. Only set when you use it",
                "10 minutes",
              ],
              [
                <code key="c">wf_consent</code>,
                "Necessary (local storage)",
                "Remembers that you've seen the cookie notice",
                "Until you clear your browser data",
              ],
              [
                "Other local storage",
                "Necessary",
                "Remembers the last account used on this device, the passport you chose for visa checks, and which notifications you've seen",
                "The account's name and email are removed when you log out; the rest stays until you clear your browser data",
              ],
              [
                "Session storage",
                "Necessary",
                "Keeps your place in password reset and your last visa-check list while you browse",
                "Until you close the tab",
              ],
            ]}
          />
          <p>
            The map is loaded through Wayfar&apos;s own address and error reports are sent to it
            too, so MapTiler and Sentry set no cookies and don&apos;t see your IP address (see the{" "}
            <Link href="/privacy">Privacy policy</Link>). We don&apos;t use advertising, social
            media or cross-site tracking cookies.
          </p>
        </>
      ),
    },
    {
      id: "choices",
      title: "3. Your choices",
      body: (
        <>
          <p>
            We only use what&apos;s needed to run Wayfar, so there is nothing to switch on. If we
            ever add preference or analytics cookies, they stay off until you choose them, and
            rejecting will be as easy as accepting.
          </p>
          <p>
            You can see your choices in <a href="#cookie-preferences">Cookie settings</a>, and
            delete cookies in your browser&apos;s settings (you&apos;ll be logged out).
          </p>
        </>
      ),
    },
    {
      id: "contact",
      title: "4. Changes and contact",
      body: (
        <p>
          We&apos;ll update this policy before we start using any new cookie, and ask for your
          consent where it&apos;s needed. Questions:{" "}
          <a href={`mailto:${OPERATOR.privacyEmail}`}>{OPERATOR.privacyEmail}</a>
        </p>
      ),
    },
  ],
};
