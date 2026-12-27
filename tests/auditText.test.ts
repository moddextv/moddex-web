import { describe, expect, it } from 'vitest';

import { getTranslator } from '@/i18n/dictionary';
import { activityNote, activityText, auditText, auditType } from '@/utils/auditText';

const de = getTranslator('de');
// money carries a no-break space before the sign
const plain = (text: string) => text.replace(/\u00a0/g, ' ');
const en = getTranslator('en');
const maersux = { id: '1', login: 'maersux', name: 'maersux', avatar: '' };
const jannis = { id: '2', login: 'itssjannis', name: 'itssjannis', avatar: '' };

// the dashboard words an event in the reader's language, never the english log line
describe('an audit row reads as a sentence', () => {
  it('words a paid cart from its values', () => {
    const row = {
      event: 'cartPaid',
      data: {
        supportCents: 500,
        designs: ['event-horizon'],
        gifts: 2,
        designGifts: 0,
        plan: 'year',
        totalCents: 4900
      },
      message: '2 paid for $5.00 support, event-horizon, 2 patron gifts, year plan',
      actor: jannis,
      subject: null
    };

    expect(plain(auditText(de, row))).toBe(
      'Gekauft: 5,00 $ Spende, event horizon, 2 Patron-Geschenke, Jahres-Abo · 49,00 $'
    );
    expect(auditText(en, row, true)).toBe(
      'itssjannis: Bought $5.00 donation, event horizon, 2 patron gifts, yearly plan · $49.00'
    );
    const donation = { ...row, data: { supportCents: 2500, designs: [], totalCents: 2500 } };
    expect(auditText(en, donation)).toBe('Donated $25.00');
    const older = { ...row, data: { designs: ['nebula'] } };
    expect(auditText(en, older)).toBe('Bought nebula');
  });

  it('names the person an admin acted on', () => {
    const row = {
      event: 'patronGranted',
      data: { days: 1, reason: 'QA' },
      message: '1 granted 1 patron day(s) to 2: QA',
      actor: maersux,
      subject: jannis
    };

    expect(auditText(de, row)).toBe('itssjannis 1 Patron-Tag geschenkt: QA');
    expect(auditText(de, row, true)).toBe('maersux: itssjannis 1 Patron-Tag geschenkt: QA');
  });

  it('falls back to the stored line with names for an event it does not know', () => {
    const row = {
      event: null,
      data: null,
      message: '1 did something to 2',
      actor: maersux,
      subject: jannis
    };

    expect(auditText(de, row)).toBe('maersux did something to itssjannis');
  });

  it('translates the type and leaves an unknown one alone', () => {
    expect(auditType(de, 'client-key')).toBe('Bot-Schlüssel');
    expect(auditType(de, 'donation')).toBe('Zahlung');
    expect(auditType(de, 'schema')).toBe('schema');
  });

  it('says what was worn before and whether the new one moves', () => {
    const own = { event: 'chatBadgeSet', message: '', actor: jannis, subject: null };

    expect(auditText(de, { ...own, data: { to: 'frost', from: 'none', animate: true } })).toBe(
      'Chat-Badge von kein Badge zu frost gewechselt, animiert'
    );
    const change = { ...own, data: { to: 'frost', from: 'nebula', animate: true } };
    expect(auditText(de, change)).toBe('Chat-Badge von nebula zu frost gewechselt, animiert');
    expect(activityText(de, change)).toBe('Chat-Badge von nebula zu frost gewechselt');
    expect(activityNote(de, change)).toBe('animiert');
    expect(auditText(de, { ...own, data: { to: 'none', from: 'nebula', animate: true } })).toBe(
      'Chat-Badge von nebula zu kein Badge gewechselt'
    );
    expect(auditText(de, { ...own, data: { to: 'still', badge: 'frost', animate: false } })).toBe(
      'Chat-Badge auf frost gesetzt, statisch'
    );
    // rows from before these fields existed
    expect(auditText(de, { ...own, subject: jannis, data: { to: 'frost' } })).toBe(
      'Chat-Badge von itssjannis auf frost gesetzt'
    );
  });

  it('words the same row for the person it is about', () => {
    const row = { event: 'giftReceived', message: '', actor: maersux, data: { months: 3 } };

    expect(auditText(en, { ...row, subject: jannis })).toBe(
      'Gift for itssjannis: 3 months of patron'
    );
    expect(activityText(en, { ...row, subject: null })).toBe('Received a gift: 3 months of patron');
    expect(
      activityText(en, { event: 'patronGranted', message: '', data: { days: 30 }, actor: maersux })
    ).toBe('Received 30 patron days');
    const back = { event: 'codeTakenBack', message: '', actor: maersux };
    expect(activityText(en, { ...back, data: { days: 0, badges: [] } })).toBe('Code taken back');
    expect(activityText(en, { ...back, data: { days: 1 } })).toBe('Code taken back: 1 patron day');
  });
});
