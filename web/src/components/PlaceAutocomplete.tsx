import { useEffect, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { searchPlaces } from '../api';
import type { PlaceItem } from '../types';

interface PlaceAutocompleteProps {
  id: string;
  value: string;
  onSelect: (place: PlaceItem) => void;
  onTextChange: (text: string) => void;
}

export function PlaceAutocomplete({ id, value, onSelect, onTextChange }: PlaceAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<PlaceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      searchPlaces(value, controller.signal)
        .then((res) => {
          setResults(res.places);
          setSearched(true);
        })
        .catch((err) => {
          if (err?.name === 'AbortError') return;
          setResults([]);
          setSearched(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const showMenu = open && (loading || results.length > 0 || (searched && value.trim().length >= 2));

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        autoComplete="off"
        placeholder="Search any city, town or village worldwide (e.g. Rajouri, Sunderbani, Tirunelveli, London)"
        value={value}
        style={{ paddingRight: value ? 30 : undefined }}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onTextChange(e.target.value);
          setSearched(false);
          setOpen(true);
        }}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear place search"
          onClick={() => {
            onTextChange('');
            setSearched(false);
            setOpen(true);
            inputRef.current?.focus();
          }}
          style={{
            position: 'absolute',
            right: 6,
            top: '50%',
            transform: 'translateY(-50%)',
            border: 'none',
            background: 'transparent',
            color: 'var(--ink-muted)',
            cursor: 'pointer',
            display: 'inline-flex',
            padding: 3,
          }}
        >
          <X size={14} />
        </button>
      )}

      {showMenu && (
        <div className="autocomplete-menu" role="listbox">
          {loading && results.length === 0 && (
            <div style={{ padding: '9px 12px', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Searching worldwide places...
            </div>
          )}

          {results.map((place) => {
            const locationParts = [
              place.admin2 && place.admin2.toLowerCase() !== place.name.toLowerCase() ? place.admin2 : '',
              place.admin1 && place.admin1.toLowerCase() !== (place.admin2 || '').toLowerCase() ? place.admin1 : '',
              place.country_code,
            ].filter(Boolean);
            return (
              <button
                key={`${place.id}-${place.lat}-${place.lon}`}
                type="button"
                className="autocomplete-item"
                onClick={() => {
                  onSelect(place);
                  setOpen(false);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <MapPin size={13} color="#a65e1e" style={{ flexShrink: 0 }} />
                  <strong>{place.name}</strong>
                  <span style={{ color: '#5A6270', fontSize: '0.8rem' }}>
                    {locationParts.join(', ')}
                  </span>
                </span>
                <span className="autocomplete-meta mono">{place.tz}</span>
              </button>
            );
          })}

          {!loading && searched && results.length === 0 && value.trim().length >= 2 && (
            <div style={{ padding: '9px 12px', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              No matching place found — try a shorter spelling or nearby district.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
