// The app fetches the chord book when a melody tab opens; the unit tests have it from the start.
import { loadChordBook } from '../src/core/chord-shapes';

await loadChordBook();
