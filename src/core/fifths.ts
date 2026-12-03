// The circle of fifths: the twelve keys clockwise by fifths from C, each major key outside and its relative minor
// inside. A chord stands on the cell of its root and third; a key is marked on its tonic and lights its signature's
// neighbourhood, the three spokes whose six triads are the key's own chords.
import type { Chord } from './harmony';
import { mod, pitchName, scaleById } from './music';
import type { ScaleId, Spelling } from './music';

export type Ring = 'major' | 'minor';
/** A cell of the circle: a spoke (0 is C at the top, clockwise) and a ring (the major key, or its relative minor inside). */
export type Place = { spoke: number; ring: Ring };
export type Key = { root: number; scaleId: ScaleId };
/**
 * One of the 24 cells. `name` is spelled as the spoke's key signature spells it, `also` is the enharmonic name of the
 * bottom spoke. `diatonic` marks the key's neighbourhood; `chords` lists the song's chords standing here, and `exact` says
 * whether one of them is the cell's own triad rather than a chord sharing its root and third (B° on the Bm cell).
 */
export type Cell = Place & { pitch: number; name: string; also?: string; key: boolean; diatonic: boolean; chords: string[]; exact: boolean };
/** `tonic` is the key's tonic spelled as its cell spells it; `signature` is the spoke its neighbourhood is centred on. */
export type FifthsCircle = { key: Place; tonic: string; signature: number; cells: Cell[] };

/** The pitch class of each spoke, clockwise from C. */
export const FIFTHS: readonly number[] = Array.from({ length: 12 }, (_, spoke) => mod(spoke * 7));
const RELATIVE = 9;
const BOTTOM = 6;
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
/** Seven fifths come back to the start a semitone up, so the spoke of a pitch is its fifth-count from C. */
export const spokeOf = (pitch: number) => mod(pitch * 7);
const spokeOfMinor = (pitch: number) => spokeOf(pitch - RELATIVE);
const pitchAt = ({ spoke, ring }: Place) => mod(FIFTHS[spoke] + (ring === 'minor' ? RELATIVE : 0));

/**
 * A chord's cell: inside when it has a minor third (minor and diminished chords, so vii° lands where a chord wheel draws it),
 * outside otherwise (major, augmented, and chords with no third, which stand on their root's key). Only a plain major or
 * minor chord, with or without sevenths and colors, is that cell's own triad.
 */
export function chordPlace(chord: Chord): Place & { exact: boolean } {
  const minor = chord.tones.some(t => t.role === 'third' && t.semitones === 3);
  return {
    spoke: minor ? spokeOfMinor(chord.root) : spokeOf(chord.root),
    ring: minor ? 'minor' : 'major',
    exact: chord.quality === 'major' || chord.quality === 'minor',
  };
}

const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every(p => b.includes(p));
const pitchesOf = (key: Key) => scaleById(key.scaleId).tones.map(t => mod(key.root + t.semitones));
const isMinor = (key: Key) => { const s = scaleById(key.scaleId).tones.map(t => t.semitones); return !s.includes(4) && s.includes(3); };

/** The key on its tonic: inside for a scale with a minor third and no major one, outside otherwise. */
export const keyPlace = (key: Key): Place =>
  isMinor(key) ? { spoke: spokeOfMinor(key.root), ring: 'minor' } : { spoke: spokeOf(key.root), ring: 'major' };

/**
 * The spoke of the key signature. A mode of the major scale reads its parent's (D dorian is C's); any other scale reads its
 * third's: the tonic's own key when major, the relative major when minor (A harmonic minor is C's).
 */
function signature(key: Key): number {
  const pitches = pitchesOf(key);
  const parent = FIFTHS.find(major => sameSet(MAJOR_STEPS.map(s => mod(major + s)), pitches));
  if (parent !== undefined) return spokeOf(parent);
  return isMinor(key) ? spokeOfMinor(key.root) : spokeOf(key.root);
}

function spell(place: Place, spelling: Spelling) {
  const suffix = place.ring === 'minor' ? 'm' : '';
  const named = (s: Spelling) => pitchName(pitchAt(place), s) + suffix;
  if (place.spoke === BOTTOM) return { name: named(spelling), also: named(spelling === 'sharps' ? 'flats' : 'sharps') };
  return { name: named(place.spoke < BOTTOM ? 'sharps' : 'flats') };
}

/** The whole circle for a key and a song's chords: 12 major cells in spoke order, then the 12 minors. */
export function fifthsCircle(key: Key, chords: readonly Chord[], spelling: Spelling): FifthsCircle {
  const home = keyPlace(key), sig = signature(key);
  const near = [sig - 1, sig, sig + 1].map(s => mod(s));
  const placed = chords.map(chord => ({ chord, place: chordPlace(chord) }));
  const cells = (['major', 'minor'] as const).flatMap(ring => FIFTHS.map((_, spoke): Cell => {
    const here = placed.filter(p => p.place.spoke === spoke && p.place.ring === ring);
    return {
      spoke, ring, pitch: pitchAt({ spoke, ring }), ...spell({ spoke, ring }, spelling),
      key: home.spoke === spoke && home.ring === ring,
      diatonic: near.includes(spoke),
      chords: [...new Set(here.map(p => p.chord.symbol))],
      exact: here.some(p => p.place.exact),
    };
  }));
  return { key: home, signature: sig, tonic: spell(home, spelling).name.replace(/m$/, ''), cells };
}
