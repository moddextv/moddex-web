import { Metadata } from 'next';
import { UnknownPage } from '@/components/Errors';

// drawn, not thrown: a thrown not-found renders empty here
export const metadata: Metadata = {
  title: 'not found',
  robots: { index: false, follow: false }
};

export default function UnmatchedPage() {
  return <UnknownPage />;
}
