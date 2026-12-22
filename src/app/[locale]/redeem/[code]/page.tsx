import { redirect } from 'next/navigation';
import { asLocale, localePath } from '@/i18n/locales';

interface Props {
  params: Promise<{ locale: string; code: string }>;
}

// a link only fills the field in: redeeming stays a click by the signed-in person
export default async function RedeemCodePage({ params }: Props) {
  const { locale, code } = await params;
  const clean = decodeURIComponent(code)
    .replace(/[^A-Za-z0-9-]/g, '')
    .slice(0, 64);

  redirect(`${localePath(asLocale(locale), '/support')}?code=${encodeURIComponent(clean)}#code`);
}
