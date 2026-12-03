import { useEffect, useState } from 'react';
import { chordBookLoaded, loadChordBook } from '../core/chord-shapes';

/** Whether the chord book is here, fetching it the first time it is `needed`. Once loaded it stays. */
export function useChordBook(needed: boolean) {
  const [ready, setReady] = useState(chordBookLoaded);
  useEffect(() => {
    if (!needed || ready) return;
    let current = true;
    void loadChordBook().then(() => { if (current) setReady(true); });
    return () => { current = false; };
  }, [needed, ready]);
  return ready;
}
