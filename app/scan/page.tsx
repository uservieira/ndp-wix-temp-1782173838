import type { Metadata } from 'next';
import ScanForm from '@/components/ScanForm';
import { BUSINESS_PHONE } from '@/lib/site';
import { entryAllowedUpstairs } from '@/lib/scan';
import './scan.css';

// Yard-sign QR page. Reached by scanning a sign, never from search.
export const metadata: Metadata = {
  title: 'LVP Price Range in One Minute',
  description: 'Answer a few quick questions and see an estimated LVP flooring price range. Final price at your free in-home measure.',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: '/scan' },
};

export default function ScanPage() {
  return (
    <main className="scan-page">
      <header className="scan-top">
        <a href="/" className="scan-brand">New Design Pro</a>
        <a href={`tel:${BUSINESS_PHONE.e164}`} className="scan-call">Call {BUSINESS_PHONE.display}</a>
      </header>
      <ScanForm allowUpstairs={entryAllowedUpstairs(process.env.ENTRY_ALLOWED_UPSTAIRS)} />
    </main>
  );
}
