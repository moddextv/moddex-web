import { asLocale, localePath } from '@/i18n/locales';
import { redirect } from 'next/navigation';

interface Props {
  params: Promise<{ locale: string }>;
}

export default async function Moved({ params }: Props) {
  redirect(localePath(asLocale((await params).locale), '/dashboard/payments'));
}
