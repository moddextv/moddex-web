import { asLocale } from '@/i18n/locales';
import { pageMetadata } from '@/misc/metadata';
import { HELD_FIELDS } from '@/misc/held';
import { config } from '@/config';
import { Metadata } from 'next';

import { Clause, Inline, LegalPage, Para } from '@/components/Legal';
import { LegalLanguageNotice } from '@/components/LegalLanguageNotice';
import { OptOutEffectEnglish } from '@/components/OptOutPromiseEnglish';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = async ({ params }: PageProps): Promise<Metadata> => ({
  ...pageMetadata('/privacy', asLocale((await params).locale)),
  title: 'Privacy',
  description: `What ${config.brand.domain} holds about an account, where it comes from, how long it is kept, and how to make it stop.`
});

const SECTIONS = [
  { id: 'summary', title: '1. The short version', short: '1. Short version' },
  { id: 'held', title: '2. What is held about an account', short: '2. What is held' },
  { id: 'source', title: '3. Where it comes from', short: '3. Where from' },
  { id: 'signing-in', title: '4. Signing in and linked accounts', short: '4. Sign-in' },
  { id: 'donations', title: '5. Payments', short: '5. Payments' },
  { id: 'not-collected', title: '6. What is never collected', short: '6. Never collected' },
  { id: 'analytics', title: '7. Visitor counting', short: '7. Visitor counting' },
  { id: 'retention', title: '8. How long it is kept', short: '8. Retention' },
  { id: 'choices', title: '9. Your choices', short: '9. Your choices' },
  { id: 'processors', title: '10. Who else sees it', short: '10. Third parties' },
  { id: 'contact', title: '11. Changes and contact', short: '11. Contact' }
] as const;

export default async function PrivacyPage({ params }: PageProps) {
  const locale = asLocale((await params).locale);
  const { name, domain, email } = config.brand;

  return (
    <LegalPage title="Privacy" sections={SECTIONS} updated="December 2026">
      <LegalLanguageNotice locale={locale} />
      <Clause id="summary" title="1. The short version">
        <Para>
          We record which Twitch accounts hold moderator, VIP or founder status in which Twitch
          channels, and the day they got it. All of it is already on Twitch for anyone who can view
          the channel. We don&apos;t read anything private, and we don&apos;t sell anything.
        </Para>
        <Para>
          The rest of this page is the detail: what exactly is held, where it comes from, how long
          it stays, and what you can do about it.
        </Para>
      </Clause>

      <Clause id="held" title="2. What is held about an account">
        <Para>
          If an account shows up on {name}, we hold the fields below about it, along with the roles
          it holds and the date each one was granted.
        </Para>

        <div className="panel grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-3">
          {HELD_FIELDS.map((field) => (
            <span key={field} className="text-ui text-primary-200">
              {field}
            </span>
          ))}
        </div>

        <Para>
          If a role is removed later, we <strong className="text-primary-100">keep</strong> the
          record and mark it as ended. Knowing that somebody held a role, and between which dates,
          is the whole point of the site. We&apos;re spelling this out because most people would
          assume the data disappears when the role does.
        </Para>
        <Para>
          A profile shows ended roles as earlier ones, with the month we noticed the end. We notice
          it the next time we read the channel, so the role may have ended sooner. Opting out and
          hiding a channel cover earlier roles exactly as they cover current ones.
        </Para>
      </Clause>

      <Clause id="source" title="3. Where it comes from">
        <Para>
          From Twitch, through their public interfaces. We read the channels somebody looks up here,
          channels that are live, and channels we come across in the role lists of others. So a
          channel can be on {name} without anyone having searched for it. We don&apos;t buy data.
          The only outside source is public chat, described below.
        </Para>
        <Para>
          If Twitch reports an account as banned or deactivated, we mark it and stop displaying it.
        </Para>
        <Para>
          Some roles we notice through public chat. A chat message carries the badges its sender
          wears, and we read those badges through public chat log services. A moderator, VIP or
          founder badge we don&apos;t know yet makes us read that channel&apos;s list from Twitch.
          Twitch has no such list for artists, so there we keep the badge itself: which account wore
          it in which channel, the day we first saw it and the month we last did. The message is
          never stored. Artists are not shown on this site yet, only moddex admins can see them. We
          record none for an account or channel that has opted out.
        </Para>
      </Clause>

      <Clause id="signing-in" title="4. Signing in and linked accounts">
        <Para>
          Signing in goes through Twitch OAuth, so we never see your Twitch password. The session is
          a signed cookie holding your Twitch id, login and permission level. It&apos;s there to
          keep you signed in, and we don&apos;t use it for tracking or advertising.
        </Para>
        <Para>
          We keep a record of each sign-in: your Twitch id, when it happened, and how many times
          you&apos;ve signed in altogether. One thing is public: an account that has signed in
          carries the verified badge on its profile. When and how often is not public. You can see
          it in your activity, moddex admins can see it, it is never shared, and it&apos;s there so
          we can tell the site is being used and notice an account being misused.
        </Para>
        <Para>
          We also keep a record of what you change here: the chat badge you pick and whether it
          moves, opting out and back in, hiding a channel or showing it again, linking or unlinking
          Discord, connecting your channel and sharing the channels you moderate. Each entry holds
          your Twitch id, what changed and when. If an admin changes something on your account, that
          is recorded with their name. You can read all of it on{' '}
          <Inline href="/settings/activity">your activity page</Inline>. Nobody else can, except
          moddex admins. It is kept indefinitely, or until you ask us to delete it.
        </Para>
        <Para>
          You can create keys for the api in <Inline href="/settings/keys">your settings</Inline>.
          We store the name you give a key, who it belongs to, when it was last used and a one-way
          hash of it, never the key itself. We count the requests made with it: how many per day, to
          which kind of page of the api, and how many failed, never whose profile was looked up. You
          and moddex admins can see that. Daily counts are deleted after about six months, and a key
          is deleted when you revoke it.
        </Para>
        <Para>
          You can share the list of channels you moderate from{' '}
          <Inline href="/settings">your settings</Inline>. We record those roles like any other role
          on this site. The token is used once to read the list and is never stored. We keep when
          you last shared it and how many channels it held.
        </Para>
        <Para>
          You can link a Discord account in <Inline href="/settings">your settings</Inline>. We
          store only the Discord account id, and only so the icon on your public profile can point
          at it. We ask for the smallest permission Discord offers: enough to read which account you
          are, and nothing that can touch your messages. The access token is used once to confirm
          the account and never stored. Remove the link and the account id goes with it. That you
          linked and unlinked one stays in your activity.
        </Para>
      </Clause>

      <Clause id="donations" title="5. Payments">
        <Para>
          Payments go through Stripe, which sells on our behalf as merchant of record through its
          Link service. Your card details, billing address, receipt and any refund request stay with
          Stripe and Link, under their own privacy policies, and never reach {name}. What we keep is
          the payment reference, the account it belongs to, what it bought and the amount. Donations
          made before December 2026 also stored the name and email address Stripe handed back.
          Payments since then store neither.
        </Para>
        <Para>
          A Patron subscription adds the date it runs until. A gift records who gave it, unless the
          giver chose to stay anonymous, and the person receiving it is shown that name, once as a
          notice and permanently in their activity.
        </Para>
        <Para>
          Redeeming a code records which code your account used and when, so it works once per
          account. A wrong code is kept for a day, with a one-way hash of your network address, to
          stop anyone guessing codes. Then it is deleted.
        </Para>
        <Para>
          The support page shows the highest total any one account has reached, as an amount and
          never with a name, because that is what the top supporter badge costs to take. Whoever
          holds that badge wears it publicly, so the two together say what they gave.
        </Para>
      </Clause>

      <Clause id="not-collected" title="6. What is never collected">
        <Para>
          The text of chat messages, private messages, Twitch email addresses, who follows whom, and
          anything else that isn&apos;t publicly visible on Twitch. No Twitch token is kept: a
          sign-in hands over an id and a name, and a channel connection leaves the grant at Twitch.
          There are no advertising trackers on this site, nothing here follows you elsewhere, and we
          don&apos;t sell or share data for marketing. We do count page views, which is the next
          section.
        </Para>
      </Clause>

      <Clause id="analytics" title="7. Visitor counting">
        <Para>
          We count page views so we can tell whether anyone is using this. The counter is{' '}
          <strong className="text-primary-100">Umami</strong> and it runs on the same server as the
          rest of {name}. No figures leave that machine, and we don&apos;t share or sell any of
          them.
        </Para>
        <Para>
          A page view records the address you visited, the page that referred you if there was one,
          your browser, operating system, device type, screen size and language, and a rough
          location worked out from your network address:{' '}
          <strong className="text-primary-100">country, region and city</strong>. The network
          address itself is never stored.
        </Para>
        <Para>
          It sets <strong className="text-primary-100">no cookies</strong> and writes nothing to
          your device. The one thing it reads is a{' '}
          <code className="text-primary-200">umami.disabled</code> flag you can set yourself to
          switch it off completely. It can&apos;t follow you to other sites, and none of what it
          records is tied to your account, even while you&apos;re signed in.
        </Para>
        <Para>
          Visits within roughly a day get grouped into one session, so the counter can tell a
          returning reader from a new one. The grouping comes from your network address and browser,
          not from anything stored on your device, and it&apos;s not a name. Nothing here identifies
          who you are.
        </Para>
        <Para>
          Addresses are recorded without their query string. That&apos;s on purpose: the page you
          return to after paying carries a Stripe reference in its address, and a counter writes
          addresses down verbatim.
        </Para>
      </Clause>

      <Clause id="retention" title="8. How long it is kept">
        <Para>
          We keep role history indefinitely. A record that expires isn&apos;t much of a record.
          Profile fields get refreshed from Twitch over time and hold the most recent values we have
          seen.
        </Para>
        <Para>
          Two things you shouldn&apos;t have to find out the hard way. <OptOutEffectEnglish /> Since
          you can switch it back off, the underlying rows still exist while it&apos;s on. And the
          database is backed up nightly, with backups kept for fourteen days, so a deletion only
          reaches the backups once that window has passed.
        </Para>
        <Para>
          If you want your data removed outright instead of hidden, just ask. The address is below.
        </Para>
      </Clause>

      <Clause id="choices" title="9. Your choices">
        <Para>
          <strong className="text-primary-100">Opt out</strong> in{' '}
          <Inline href="/settings">your settings</Inline> at any time. One switch, it takes effect
          immediately, and you can undo it. A chat badge is the exception: chat clients look it up
          by your Twitch id, so while you wear one that id stays in the public badge list. Take the
          badge off in your settings and it is gone from there too.
        </Para>
        <Para>
          <strong className="text-primary-100">Hide single channels</strong> from your own profile,
          from the eye beside a row on it or in your settings. A hidden channel leaves your lists,
          your counts and the api. The channel&apos;s own list is the channel&apos;s and still shows
          you.
        </Para>
        <Para>
          <strong className="text-primary-100">Unlink Discord</strong> in the same place. That
          deletes the account id.
        </Para>
        <Para>
          <strong className="text-primary-100">Ask for a copy, a correction or a deletion</strong>{' '}
          by email. Depending on where you live you may have a legal right to these. Either way, the
          address below reaches a person.
        </Para>
      </Clause>

      <Clause id="processors" title="10. Who else sees it">
        <Para>
          Twitch, as the source of the data and the sign-in provider. Stripe and its Link service,
          for payments. Discord, if you choose to link an account. The server is rented hosting.
          Nobody else gets access to the database, and no third party receives the data for their
          own purposes.
        </Para>
      </Clause>

      <Clause id="contact" title="11. Changes and contact">
        <Para>
          This page changes when the service does, and the date at the top says when it last did. If
          you keep using the site after a change, the current version applies.
        </Para>
        <Para>
          Questions, corrections and deletion requests:{' '}
          <a href={`mailto:${email}`} className="text-primary-100 font-semibold hover:underline">
            {email}
          </a>
          . The terms of use are on the <Inline href="/tos">terms page</Inline>, and {domain} is not
          affiliated with Twitch.
        </Para>
      </Clause>
    </LegalPage>
  );
}
