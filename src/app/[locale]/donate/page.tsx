import { permanentRedirect } from 'next/navigation';
import { asLocale, localePath } from '@/i18n/locales';

// the donation page became /support with the shop, and old links still land there
export default async function DonatePage({ params }: { params: Promise<{ locale: string }> }) {
  permanentRedirect(localePath(asLocale((await params).locale), '/support'));
}
