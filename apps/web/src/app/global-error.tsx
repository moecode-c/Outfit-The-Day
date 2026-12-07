'use client';
import { useEffect } from 'react';

/** Last resort: the layout itself crashed, so there are no styles, fonts or translations to rely on. */
export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', textAlign: 'center', fontFamily: 'system-ui, sans-serif', background: '#fff', color: '#0a0a0a' }}>
        <title>OTD</title>
        <main style={{ padding: 24 }}>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 56, margin: 0 }}>OTD</p>
          <p>Something went wrong. Please try again.</p>
          <p lang="ar" dir="rtl">حدث خطأ ما. يرجى المحاولة مرة أخرى.</p>
          <button onClick={reset} style={{ marginTop: 16, padding: '14px 28px', border: 0, background: '#0a0a0a', color: '#fff', font: 'inherit', cursor: 'pointer' }}>Try again · حاول مجددًا</button>
        </main>
      </body>
    </html>
  );
}
