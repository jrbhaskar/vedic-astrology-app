import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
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
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      searchPlaces(value)
        .then((res) => setResults(res.places))
        .catch(() => setResults([]));
    }, 140);
    return () => window.clearTimeout(timer);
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

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <input
        id={id}
        type="text"
        autoComplete="off"
        placeholder="Search city (e.g. Mumbai, Bengaluru, London)"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onTextChange(e.target.value);
          setOpen(true);
        }}
      />
      {open && results.length > 0 && (
        <div className="autocomplete-menu" role="listbox">
          {results.map((place) => (
            <button
              key={place.id}
              type="button"
              className="autocomplete-item"
              onClick={() => {
                onSelect(place);
                setOpen(false);
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <MapPin size={13} color="#a65e1e" />
                <strong>{place.name}</strong>
                <span style={{ color: '#5A6270' }}>
                  {place.admin1 ? `${place.admin1}, ` : ''}
                  {place.country_code}
                </span>
              </span>
              <span className="autocomplete-meta mono">{place.tz}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
