'use client';

import { useEffect } from 'react';

// Fires the GTM dataLayer event on the thank-you page. Google Ads is configured to match this URL:
// URL starts with: www.newdesignpro.com/quote-thank-you

export default function ThankYouTracking({ reference }: { reference: string }) {
  useEffect(() => {
    // GTM dataLayer push — Google Ads conversion tag fires on this event OR on URL match
    if (typeof window !== 'undefined') {
      const w = window as unknown as {
        dataLayer?: unknown[];
      };

      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({
        event: 'quote_lead_confirmed',
        reference,
        value: 250,
        currency: 'USD',
      });

      // No Meta Lead here: the quote form already fired it once (Pixel + server, same event id).
      // Firing it again on this page counted every quote twice.
    }
  }, [reference]);

  return null;
}
