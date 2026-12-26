import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { fetchSiteHits, recordSiteHit, type SiteHitsResult } from '../api';

const SESSION_KEY = 'spanchang_hit_counted_v1';

export function HitCounterBadge() {
  const [hits, setHits] = useState<SiteHitsResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    let alreadyCounted = false;
    try {
      alreadyCounted = window.sessionStorage.getItem(SESSION_KEY) === '1';
      if (!alreadyCounted) {
        window.sessionStorage.setItem(SESSION_KEY, '1');
      }
    } catch {
      alreadyCounted = false;
    }

    const req = alreadyCounted ? fetchSiteHits() : recordSiteHit();
    req
      .then((res) => {
        if (!cancelled) setHits(res);
      })
      .catch(() => {
        if (!cancelled) setHits(null);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!hits || !hits.available || hits.total === null) {
    return null;
  }

  return (
    <div
      className="pc-hit-counter no-print"
      aria-label={`Website hits: ${hits.total.toLocaleString()}`}
      title={
        hits.today !== null
          ? `Total visits: ${hits.total.toLocaleString()} · Today (${hits.today_date} IST): ${hits.today.toLocaleString()}`
          : `Total visits: ${hits.total.toLocaleString()}`
      }
    >
      <Eye size={13} color="#a3171d" aria-hidden="true" />
      <span className="pc-hit-label">Hits</span>
      <span className="pc-hit-val">{hits.total.toLocaleString()}</span>
      {hits.today !== null && (
        <span className="pc-hit-today">· Today {hits.today.toLocaleString()}</span>
      )}
    </div>
  );
}
