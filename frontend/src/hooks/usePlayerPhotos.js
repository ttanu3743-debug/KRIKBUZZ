import { useEffect, useRef, useState } from 'react';
import { fetchPlayerPhotos } from '../services/api.js';

const sharedPhotoMap = new Map();
const requestedSet = new Set();

/**
 * Batch-fetches verified real cricketer portraits (Wikipedia/local/API) once per player name.
 */
export function usePlayerPhotos(names = []) {
  const [, bump] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    const toFetch = [];
    for (const raw of names) {
      const name = String(raw || '').trim();
      if (name.length < 2) continue;
      if (!requestedSet.has(name) && !sharedPhotoMap.has(name)) {
        requestedSet.add(name);
        toFetch.push(name);
      }
    }

    if (toFetch.length === 0) return undefined;

    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      fetchPlayerPhotos(toFetch)
        .then(({ data }) => {
          const map = data?.photos || {};
          let changed = false;
          Object.entries(map).forEach(([k, v]) => {
            sharedPhotoMap.set(k, v || '');
            changed = true;
          });
          if (changed) bump((n) => n + 1);
        })
        .catch(() => {
          // Leave fallback initials intact
        });
    }, 80);

    return () => clearTimeout(timerRef.current);
  }, [names.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  return (name) => sharedPhotoMap.get(String(name || '').trim()) || '';
}
