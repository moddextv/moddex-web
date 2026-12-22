import { permanentRedirect } from 'next/navigation';
import { asLocale, localePath } from '@/i18n/locales';

interface Props {
  params: Promise<{ locale: string }>;
}

export default async function RedeemPage({ params }: Props) {
  const locale = asLocale((await params).locale);

  permanentRedirect(`${localePath(locale, '/support')}#code`);
}
