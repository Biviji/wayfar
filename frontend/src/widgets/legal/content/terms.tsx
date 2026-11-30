import Link from "next/link";
import { DEMO_NOTICE, LEGAL_UPDATED, OPERATOR } from "../model/operator";
import type { LegalDoc } from "../model/types";

const support = <a href={`mailto:${OPERATOR.supportEmail}`}>{OPERATOR.supportEmail}</a>;

/** The terms of use (keep them in step with what the app does, like the privacy policy). */
export const TERMS: LegalDoc = {
  title: "Terms of use",
  updated: LEGAL_UPDATED,
  notice: DEMO_NOTICE,
  short: [
    "Wayfar helps you plan trips. Visa results are information, not legal advice or a guarantee of entry.",
    "You own what you add. You let us store and show it only so the service works for you and the people you share with.",
    "Be respectful, and only invite people who are happy to be invited.",
    "Wayfar is free. You can stop using it, download your data and delete your account at any time.",
  ],
  sections: [
    {
      id: "about",
      title: "1. About these terms",
      body: (
        <p>
          These terms are an agreement between you and <b>{OPERATOR.name}</b>, {OPERATOR.address}{" "}
          (&quot;Wayfar&quot;, &quot;we&quot;, &quot;us&quot;). By creating an account or using
          Wayfar you agree to them. Please also read the <Link href="/privacy">Privacy policy</Link>
          , which explains how we handle your data.
        </p>
      ),
    },
    {
      id: "who",
      title: "2. Who can use Wayfar",
      body: (
        <ul>
          <li>You must be at least 16 years old.</li>
          <li>
            If you are under the age of majority where you live (18 in Malaysia), you need
            permission from a parent or guardian.
          </li>
          <li>
            Give accurate information and keep your password safe. Tell us straight away if you
            think someone else is using your account.
          </li>
        </ul>
      ),
    },
    {
      id: "visa",
      title: "3. Visa and entry information",
      body: (
        <ul>
          <li>
            <b>Visa results and entry requirements are general information only.</b> They come from
            our dataset of visa rules and the details you give us, and may be incomplete or out of
            date. Results we haven&apos;t confirmed against an official source are marked as
            unconfirmed. They are not legal or immigration advice.
          </li>
          <li>
            Rules can change without notice. Always confirm with the embassy, consulate or official
            government website of your destination before you book or travel.
          </li>
          <li>
            Final entry decisions are made by border officials. Having the documents we list
            doesn&apos;t guarantee entry.
          </li>
          <li>
            You are responsible for having a valid passport, visas and any other documents you need.
          </li>
          <li>
            As far as the law allows, we are not responsible for refused entry, missed trips or
            costs caused by relying on visa information shown in Wayfar.
          </li>
        </ul>
      ),
    },
    {
      id: "content",
      title: "4. Your content",
      body: (
        <>
          <p>
            You keep ownership of everything you add: trips, plans, journal notes, photos and
            documents. You give us a worldwide, non-exclusive, royalty-free licence to store, copy
            and show it only as needed to run Wayfar for you and for the people you choose to share
            with. The licence ends when you delete the content or your account, except for encrypted
            backups, which are deleted within 30 days.
          </p>
          <p>
            You must have the right to upload what you add. Files are checked for viruses, and we
            refuse files that aren&apos;t safe. The documents you upload stay private to you.
          </p>
        </>
      ),
    },
    {
      id: "shared",
      title: "5. Shared trips and companions",
      body: (
        <ul>
          <li>
            When you invite companions to a trip, they see its plan, places and bookings, and can
            change them if you let them edit. They never see your documents or travel profile.
          </li>
          <li>
            Only invite people who agree to receive an invitation. You are responsible for what you
            share with them.
          </li>
          <li>The trip owner can change roles or remove companions at any time.</li>
          <li>
            A shared trip belongs to everyone on it. If its owner deletes their account, the trip
            stays with the companions and passes to one of them, without the owner&apos;s documents,
            journal and cover photo.
          </li>
          <li>
            If you publish a trip, other travellers can see it on your profile until you make it
            private again.
          </li>
        </ul>
      ),
    },
    {
      id: "use",
      title: "6. Acceptable use",
      body: (
        <>
          <p>Don&apos;t:</p>
          <ul>
            <li>break the law or help others to do so</li>
            <li>
              upload content you don&apos;t have the rights to, or content that is illegal, hateful
              or harassing
            </li>
            <li>
              try to get into other people&apos;s accounts or data, or test, scan or break our
              security
            </li>
            <li>scrape the service, overload it, or use it to send spam or unwanted invitations</li>
            <li>pretend to be someone else</li>
          </ul>
          <p>
            We may remove content or suspend accounts that break these rules. Where reasonable,
            we&apos;ll tell you why and give you a chance to respond.
          </p>
        </>
      ),
    },
    {
      id: "others",
      title: "7. Other sites and services",
      body: (
        <p>
          Wayfar links to embassies, government sites, airlines, hotels and other services, and lets
          you sign in with Google. They are run by others under their own terms, and we are not
          responsible for them.
        </p>
      ),
    },
    {
      id: "price",
      title: "8. Price",
      body: (
        <p>
          Wayfar is free. If we ever add paid features, we&apos;ll tell you the price and terms
          clearly first, and you won&apos;t be charged without agreeing.
        </p>
      ),
    },
    {
      id: "ours",
      title: "9. Our rights",
      body: (
        <p>
          The Wayfar name, logo, design and software belong to us or our licensors. These terms
          don&apos;t give you any rights to them other than using the service.
        </p>
      ),
    },
    {
      id: "availability",
      title: "10. Availability and changes",
      body: (
        <p>
          We work to keep Wayfar running but can&apos;t promise it will always be available or free
          of errors. We may change or stop features. If we stop the whole service, we&apos;ll give
          you at least 30 days&apos; notice so you can download your data.
        </p>
      ),
    },
    {
      id: "ending",
      title: "11. Ending your account",
      body: (
        <p>
          You can download your data and delete your account at any time in{" "}
          <Link href="/settings">Settings</Link>. We may suspend or close accounts that seriously or
          repeatedly break these terms, or where the law requires it.
        </p>
      ),
    },
    {
      id: "liability",
      title: "12. Disclaimers and liability",
      body: (
        <>
          <p>
            Nothing in these terms limits rights you have as a consumer that can&apos;t be limited
            by law (including under Malaysia&apos;s Consumer Protection Act 1999), or our liability
            for death or personal injury caused by negligence, for fraud, or for anything else that
            can&apos;t be excluded by law.
          </p>
          <p>
            Otherwise, as far as the law allows, Wayfar is provided &quot;as is&quot;, and we are
            not liable for indirect or consequential losses, or for losses caused by events outside
            our reasonable control. Since Wayfar is free, our total liability to you is limited to
            RM 100.
          </p>
        </>
      ),
    },
    {
      id: "changes",
      title: "13. Changes to these terms",
      body: (
        <p>
          If we make important changes, we&apos;ll tell you by email at least 30 days before they
          apply. If you don&apos;t agree, you can delete your account before then.
        </p>
      ),
    },
    {
      id: "law",
      title: "14. Law and disputes",
      body: (
        <>
          <p>
            These terms are governed by the laws of Malaysia. Disputes go to the courts of Kuala
            Lumpur, unless the law of the country where you live gives you the right to bring a
            claim in your local courts or under your local consumer law.
          </p>
          <p>Please contact us first at {support} so we can try to solve the problem.</p>
        </>
      ),
    },
    {
      id: "contact",
      title: "15. Contact",
      body: (
        <p>
          {OPERATOR.name}, {OPERATOR.address}, {support}
        </p>
      ),
    },
  ],
};
