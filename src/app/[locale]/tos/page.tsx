import { asLocale } from '@/i18n/locales';
import { pageMetadata } from '@/misc/metadata';
import { HELD_FIELDS } from '@/misc/held';
import { config } from '@/config';
import { Metadata } from 'next';

import { Clause, Inline, LegalPage, Para } from '@/components/Legal';
import { LegalLanguageNotice } from '@/components/LegalLanguageNotice';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: PageProps): Promise<Metadata> => ({
  ...pageMetadata('/tos', asLocale((await params).locale)),
  title: 'Terms of Service',
  description: `The terms for using ${config.brand.domain}, what data it holds about a listed account, and how to opt out.`
});

const SECTIONS = [
  { id: 'acceptance', title: '1. Acceptance', short: '1. Acceptance' },
  { id: 'service', title: '2. What this service does', short: '2. What this does' },
  { id: 'your-data', title: '3. Your data', short: '3. Your data' },
  { id: 'accounts', title: '4. Accounts and payments', short: '4. Accounts' },
  { id: 'use', title: '5. Acceptable use', short: '5. Acceptable use' },
  { id: 'disclaimer', title: '6. Disclaimer and liability', short: '6. Disclaimer' },
  { id: 'changes', title: '7. Changes', short: '7. Changes' },
  { id: 'contact', title: '8. Contact', short: '8. Contact' }
] as const;

export default async function TosPage({ params }: PageProps) {
  const locale = asLocale((await params).locale);
  const { name, url, domain, email } = config.brand;

  return (
    <LegalPage title="Terms of Service" sections={SECTIONS}>
      <LegalLanguageNotice locale={locale} />
      <Clause id="acceptance" title="1. Acceptance">
        <Para>
          By accessing{' '}
          <a href={url} className="text-primary-100 font-semibold hover:underline">
            {domain}
          </a>{' '}
          you agree to these terms. If you don&apos;t agree with part of them, please don&apos;t use
          the site.
        </Para>
      </Clause>

      <Clause id="service" title="2. What this service does">
        <Para>
          {name} records which Twitch accounts hold moderator, VIP, founder or artist status in
          which Twitch channels, and when they got it. We read it from Twitch&apos;s own interfaces,
          and all of it is visible to anyone who can view the channel.
        </Para>
        <Para>
          A channel only gets indexed once somebody looks it up. We don&apos;t read chat messages,
          private messages, email addresses, or anything that isn&apos;t publicly visible on Twitch.
        </Para>
      </Clause>

      <Clause id="your-data" title="3. Your data">
        <Para>
          If you&apos;re listed on {name}, we hold the fields below plus the roles described above.
        </Para>

        <div className="panel grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-3">
          {HELD_FIELDS.map((field) => (
            <span key={field} className="text-ui text-primary-200">
              {field}
            </span>
          ))}
        </div>

        <Para>
          <strong className="text-primary-100">You can opt out at any time</strong>, from{' '}
          <Inline href="/settings">your settings</Inline>. What that does, exactly, is on the{' '}
          <Inline href="/privacy">privacy page</Inline>, which is the page that promises it.
        </Para>
        <Para>
          If Twitch reports an account as banned or deactivated, we mark it and stop displaying it.
        </Para>
      </Clause>

      <Clause id="accounts" title="4. Accounts and payments">
        <Para>
          Signing in goes through Twitch OAuth, so we never see your Twitch password. Payments go
          through Stripe, which sells as merchant of record through its Link service and handles the
          card details, sales tax and receipts.
        </Para>
        <Para>
          Support, gifts and shop badges are one-time payments. Patron renews every month or every
          year until you stop it in your settings, and then runs to the end of the period already
          paid for. What you get is cosmetic: badges in chat and on {name}, with no monetary value.
          Their designs may change. A badge bought in the shop stays yours for as long as the
          service runs.
        </Para>
        <Para>
          While you&apos;re a Patron, the badges you wear can move in chat. When Patron ends they
          stand still again, and everything you bought or unlocked stays yours. Some shop badges are
          sold only for a while or are later taken out of the shop. If you bought one, you keep it.
          A price change never touches a period you have already paid for.
        </Para>
        <Para>
          A gift goes to the Twitch account that holds the login you entered when you paid, and
          can&apos;t be moved to another account afterwards. Gifted Patron time is added after
          whatever time the recipient already has, a running subscription included, and doesn&apos;t
          renew on its own. If you give anonymously, the recipient isn&apos;t told who it was from.
        </Para>
        <Para>
          A code can grant Patron time or a badge. Each one works once per account, can&apos;t be
          exchanged for money, and may be withdrawn if it was obtained by fraud.
        </Para>
        <Para>
          Badges arrive right after the payment. By paying you ask for that to happen at once and
          accept that this ends the right of withdrawal for digital content under EU and similar
          consumer law. Within 60 days you can still ask for a refund through Link, and a refund
          takes back what that payment bought, from the recipient too when it was a gift. The same
          happens when a payment is disputed. If something went wrong, write to us and we&apos;ll
          sort it out.
        </Para>
      </Clause>

      <Clause id="use" title="5. Acceptable use">
        <Para>
          Don&apos;t use {name} to harass, dox, or target anyone, and don&apos;t try to disrupt the
          service or scrape it in a way that degrades it for everyone else. The public API is
          provided as-is, and rate limits may be applied or changed without notice.
        </Para>
      </Clause>

      <Clause id="disclaimer" title="6. Disclaimer and liability">
        <Para>
          {name} is provided &quot;as is&quot;, without warranty of any kind. The data is gathered
          automatically and may be incomplete, stale, or wrong. Please don&apos;t rely on it for any
          decision that matters.
        </Para>
        <Para>
          To the extent permitted by law, we&apos;re not liable for any damages arising from the use
          of, or inability to use, this site. Some jurisdictions don&apos;t allow such limitations,
          in which case they may not apply to you.
        </Para>
      </Clause>

      <Clause id="changes" title="7. Changes">
        <Para>
          We may revise these terms at any time. If you keep using the site, you accept the current
          version.
        </Para>
      </Clause>

      <Clause id="contact" title="8. Contact">
        <Para>
          Questions about these terms, your data, or anything else:{' '}
          <a href={`mailto:${email}`} className="text-primary-100 font-semibold hover:underline">
            {email}
          </a>
          .
        </Para>
      </Clause>
    </LegalPage>
  );
}
