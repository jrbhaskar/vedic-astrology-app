import { useEffect, useRef } from 'react';

interface AdSlotProps {
  slotId: string;
  format?: 'auto' | 'horizontal' | 'rectangle';
  label?: string;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const ADSENSE_CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT as string | undefined)?.trim();

/**
 * Policy-safe Google AdSense slot wrapper.
 * Renders nothing until VITE_ADSENSE_CLIENT (real ca-pub-... ID) is configured,
 * so the site never displays blank placeholders or fake ads.
 */
export function AdSlot({ slotId, format = 'auto', label = 'Advertisement' }: AdSlotProps) {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!ADSENSE_CLIENT || !slotId || pushedRef.current) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushedRef.current = true;
    } catch {
      // Ignore if AdSense script is blocked by browser privacy tools.
    }
  }, [slotId]);

  if (!ADSENSE_CLIENT || !slotId) {
    return null;
  }

  return (
    <aside
      aria-label={label}
      className="no-print"
      style={{
        margin: '18px auto 0',
        padding: '8px 12px',
        background: 'var(--paper)',
        border: '1px solid var(--hair)',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          fontSize: '0.62rem',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          color: 'var(--muted)',
          marginBottom: 4,
        }}
      >
        {label}
      </div>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slotId}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
