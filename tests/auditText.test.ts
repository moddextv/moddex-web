import { describe, expect, it } from 'vitest';

import { getTranslator } from '@/i18n/dictionary';
import { auditText, auditType } from '@/utils/auditText';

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
        plan: 'year'
      },
      message: '2 paid for $5.00 support, event-horizon, 2 patron gifts, year plan',
      actor: jannis,
      subject: null
    };

    expect(plain(auditText(de, row))).toBe(
      'Bezahlt: 5,00 $ Support, event horizon, 2 Patron-Geschenke, Jahres-Abo'
    );
    expect(auditText(en, row, true)).toBe(
      'itssjannis: Paid for $5.00 support, event horizon, 2 patron gifts, yearly plan'
    );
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
});
