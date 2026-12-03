// Short melodic ideas and scale runs, played inside whatever key and form the atlas shows. A phrase is written as
// scale degrees and beats, not frets, so one phrase plays in every key and every form of its family. Placing it in a
// form gives a `SongPath` with a single segment, so the board, the backing and the player treat it as they treat a song:
// what is heard is what is drawn.
import { parseChord } from './harmony';
import type { Chord } from './harmony';
import { mod, noteId, pitchName, selectedPitches, STRINGS, tuningFor } from './music';
import type { Family, ScaleId, Spelling } from './music';
import type { Neck, SongChord, SongNote, SongPath, Tech } from './song';
export { heardMidi } from './song';
import type { Study } from './study';

/**
 * `melody` and `chords` are space-separated tokens, each `thing:beats`. A melody token is a degree as the app labels
 * them (`1`, `♭3`, `5`), raised an octave by each `'` and lowered by each `,` (ABC's marks), or `r` for a rest. Octaves
 * count from the phrase's root. A chord token is a Roman numeral of the key: `I`, `iv`, `♭VII`, `V7`, `vii°`, `iiø`, and
 * a power chord `i5`. Beats may be fractions: `1/3` is a triplet eighth.
 *
 * A melody note may carry a guitar tab's marks for how it is played: `h5` hammers on from the note before, `p5` pulls
 * off, `/5` and `\5` slide up and down to it (with no note before, they slide in from two frets below or above);
 * `4b5` frets the 4 and bends it up to the 5, and `4b5r` bends and releases it. Hammers, pulls and slides keep the two
 * notes on one string, so a lick may lie only in some forms: `forms` names them (every form when absent).
 */
export type Phrase = { id: string; title: string; why: string; family: Family; tempo: number; meter: [number, number]; chords: string; melody: string; forms?: number[] };
export type RunKind = 'scale' | 'threes' | 'fours' | 'thirds' | 'pedal' | 'triplets' | 'legato';
export type Key = { root: number; scaleId: ScaleId; spelling?: Spelling };

const DEGREES: Record<string, number> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };
const ACCIDENTAL: Record<string, number> = { '♭': -1, b: -1, '♯': 1, '#': 1, '': 0 };
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Semitones above the root for a degree like `♭3`, `5` or `1'`. */
export function degreeSemitones(text: string): number {
  const match = /^([♭b♯#]?)([1-7])([',]*)$/.exec(text);
  if (!match) throw new SyntaxError(`"${text}" is not a degree`);
  const [, accidental, degree, marks] = match;
  return DEGREES[degree] + ACCIDENTAL[accidental] + [...marks].reduce((sum, m) => sum + (m === "'" ? 12 : -12), 0);
}

const beatsOf = (text: string) => { const [top, bottom = '1'] = text.split('/'); return Number(top) / Number(bottom); };
// Starts are summed from lengths; three triplets must land on the beat exactly. Every length used (sixteenths,
// triplets) is a whole number of 48ths of a beat.
const onGrid = (beat: number) => Math.round(beat * 48) / 48;
const tokens = (text: string) => text.trim().split(/\s+/).map(token => {
  const [thing, beats = '1'] = token.split(':');
  return { thing, beats: beatsOf(beats) };
});

/** The chords a progression names, in the key whose root is given, with their starts and lengths in beats. */
export function chordsOf(progression: string, root: number, spelling: Spelling = 'sharps'): SongChord[] {
  let start = 0;
  return tokens(progression).map(({ thing, beats }, index) => {
    const match = /^([♭b♯#]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(°|ø)?(maj7|7|5)?$/.exec(thing);
    if (!match) throw new SyntaxError(`"${thing}" is not a Roman numeral`);
    const [, accidental, numeral, diminished, seventh] = match;
    const minor = numeral === numeral.toLowerCase();
    const step = ROMAN.indexOf(numeral.toUpperCase());
    // A power chord has no third, so `i5` and `I5` are the same chord.
    const suffix = seventh === '5' ? '5' : diminished === 'ø' ? 'm7b5' : diminished ? (seventh ? 'dim7' : 'dim')
      : seventh === 'maj7' ? (minor ? 'mmaj7' : 'maj7') : seventh ? (minor ? 'm7' : '7') : minor ? 'm' : '';
    const chordRoot = mod(root + DEGREES[step + 1] + ACCIDENTAL[accidental]);
    const chord: Chord = parseChord(pitchName(chordRoot, spelling) + suffix)!;
    const span = { index, chord, start, beats };
    start = onGrid(start + beats);
    return span;
  });
}

const DEGREE = "[♭b♯#]?[1-7][',]*";
const NOTE = new RegExp(`^(h|p|/|\\\\)?(${DEGREE})(?:b(${DEGREE})(r)?)?$`);
const LINKED = new Set<Tech['kind']>(['hammer', 'pull', 'slide']);
/** A note reached from the one before on the same string, without picking. */
export const linked = (tech?: Tech) => !!tech && LINKED.has(tech.kind);
type Written = { semitones: number; start: number; beats: number; tech?: Tech };

/** A melody's notes as semitones above the root, timed, with how each is played. Marks a hand cannot play are refused. */
function readMelody(melody: string): Written[] {
  const notes: Written[] = [];
  let start = 0, before: Written | undefined;
  for (const { thing, beats } of tokens(melody)) {
    const at = start;
    start = onGrid(start + beats);
    if (thing === 'r') { before = undefined; continue; }
    const match = NOTE.exec(thing);
    if (!match) throw new SyntaxError(`"${thing}" is not a note`);
    const [, mark, degree, target, release] = match;
    const note: Written = { semitones: degreeSemitones(degree), start: at, beats };
    const refuse = (why: string) => { throw new SyntaxError(`"${thing}": ${why}`); };
    if (target) {
      if (mark) refuse('a bent note takes no other mark');
      const up = degreeSemitones(target) - note.semitones;
      if (up < 1 || up > 2) refuse('a bend rises one or two semitones');
      note.tech = { kind: 'bend', semitones: up, release: !!release };
    } else if (mark && !before) {
      if (mark === 'h' || mark === 'p') refuse('a hammer-on or pull-off needs a note before it');
      note.tech = { kind: 'slide-in', from: mark === '/' ? -2 : 2 };
    } else if (mark && before) {
      if (before.tech?.kind === 'bend' && !before.tech.release) refuse('nothing links from a bend that is not released');
      const step = note.semitones - before.semitones;
      if (mark === 'h' && !(step >= 1 && step <= 4)) refuse('a hammer-on rises one to four frets');
      if (mark === 'p' && !(step <= -1 && step >= -4)) refuse('a pull-off falls one to four frets');
      if (mark === '/' && step < 1) refuse('a slide up rises');
      if (mark === '\\' && step > -1) refuse('a slide down falls');
      note.tech = { kind: mark === 'h' ? 'hammer' : mark === 'p' ? 'pull' : 'slide' };
    }
    notes.push(note);
    before = note;
  }
  return notes;
}

type Timed = { midi: number; start: number; beats: number; tech?: Tech };
type Placed = Timed & { string: number; fret: number; stretch?: boolean };

/**
 * Where each pitch lies in the form, then the fingering with least travel between notes. A note of the scale lies
 * inside the form; a note the scale lacks (the ♭6 a minor pentatonic leaves out) may be reached a fret past it, as the
 * hand reaches it. A bend is fretted on the top four strings, where strings bend; a slide in starts on a fret; a note
 * reached by hammer, pull or slide is on the string of the note before. Nothing if a note does not fit.
 */
function finger(notes: Timed[], study: Study, neck: Neck, scale: Set<number>): Placed[] | undefined {
  const tuning = tuningFor(neck.lowest, neck.fourths).midi;
  const options = notes.map(note => STRINGS.flatMap(string => {
    const row = study.rows.find(r => r.string === string), fret = note.midi - tuning[string - 1];
    if (!row || fret < 0 || fret > neck.frets) return [];
    const past = Math.max(0, row.left - fret, fret - row.right);
    if (note.tech?.kind === 'bend' && string > 4) return [];
    if (note.tech?.kind === 'slide-in' && fret + note.tech.from < 1) return [];
    return past === 0 || (past === 1 && !scale.has(mod(note.midi))) ? [{ ...note, string, fret, stretch: past > 0 }] : [];
  }));
  if (!options.length || options.some(o => !o.length)) return undefined;
  const travel = (a: Placed, b: Placed) => linked(b.tech) && a.string !== b.string ? Infinity : Math.abs(a.fret - b.fret) + Math.abs(a.string - b.string) * .5 + (b.stretch ? 1 : 0);
  let cost = options[0].map(() => 0);
  const back: number[][] = [[]];
  for (let k = 1; k < options.length; k++) {
    const step = options[k].map(o => options[k - 1].reduce((best, p, j) => {
      const total = cost[j] + travel(p, o);
      return total < best.total ? { total, from: j } : best;
    }, { total: Infinity, from: 0 }));
    cost = step.map(s => s.total);
    back.push(step.map(s => s.from));
  }
  const chosen: Placed[] = [];
  if (Math.min(...cost) === Infinity) return undefined;
  let at = cost.indexOf(Math.min(...cost));
  for (let k = options.length - 1; k >= 0; k--) { chosen.unshift(options[k][at]); at = back[k][at]; }
  return chosen;
}

function pathOf(placed: Placed[], chords: SongChord[], key: Key, study: Study, tempo: number, meter: [number, number]): SongPath {
  const length = Math.max(...placed.map(n => n.start + n.beats), ...chords.map(c => c.start + c.beats));
  const perBar = meter[0] * 4 / meter[1];
  const chordAt = (beat: number) => chords.filter(c => c.start <= beat).at(-1)?.index ?? null;
  const notes: SongNote[] = placed.map((n, index) => ({ index, midi: n.midi, start: n.start, beats: n.beats, id: noteId(n.string, n.fret), string: n.string, fret: n.fret, segment: 0, stretch: !!n.stretch, chord: chordAt(n.start), ...(n.tech && { tech: n.tech }) }));
  return {
    root: key.root, scaleId: key.scaleId, tempo, meter, length, notes, chords,
    bars: Array.from({ length: Math.ceil(length / perBar) }, (_, k) => k * perBar),
    segments: [{ index: 0, study, from: 0, to: notes.length - 1, start: 0, beats: length }],
  };
}

// The roots that could start a phrase, lowest first: every octave of the key's root the neck can sound.
function roots(root: number, neck: Neck) {
  const tuning = tuningFor(neck.lowest, neck.fourths).midi;
  const low = Math.min(...tuning) - 24, high = Math.max(...tuning) + neck.frets;
  const all: number[] = [];
  for (let midi = low; midi <= high; midi++) if (mod(midi) === mod(root)) all.push(midi);
  return all;
}

/** The phrase in this key, in this form: at the lowest octave where every note lies inside the form, or nothing. */
export function placePhrase(phrase: Phrase, key: Key, study: Study, neck: Neck): SongPath | undefined {
  const written = readMelody(phrase.melody);
  const chords = chordsOf(phrase.chords, key.root, key.spelling);
  const scale = new Set(selectedPitches({ root: key.root, scaleId: key.scaleId, customPitches: [] }));
  for (const base of roots(key.root, neck)) {
    const placed = finger(written.map(n => ({ midi: base + n.semitones, start: n.start, beats: n.beats, tech: n.tech })), study, neck, scale);
    if (placed) return pathOf(placed, chords, key, study, phrase.tempo, phrase.meter);
  }
  return undefined;
}

export const RUN_KINDS: readonly { kind: RunKind; title: string; why: string }[] = [
  { kind: 'scale', title: 'Up and down the form', why: 'Every note the form holds, root to root and back: the ground every phrase stands on.' },
  { kind: 'threes', title: 'In threes', why: 'Three notes up, step back, three up again: a sequence turns a scale into a line that moves.' },
  { kind: 'fours', title: 'In fours', why: 'The same idea in groups of four, falling evenly on the beat.' },
  { kind: 'thirds', title: 'In thirds', why: 'Skip a note, step back: wider leaps that still sound like the scale.' },
  { kind: 'pedal', title: 'Pedal on the root', why: 'The low root struck between every note of the climb: the line rises over a note that never moves, a rock and metal staple.' },
  { kind: 'legato', title: 'Hammer up, pull down', why: 'Pick the first note on each string and hammer on the next; coming down, pull off: the line flows instead of being picked note by note.' },
  { kind: 'triplets', title: 'Falling triplets', why: 'Three down, step back, three down, in triplets from the top root: the fast descending run of rock solos.' },
];

/**
 * A run through the form, generated from it rather than written: the scale's notes inside the form from its lowest
 * root to its highest, in the pattern asked for, in eighth notes over the key's own chord.
 */
export function runPath(kind: RunKind, key: Key, family: Family, study: Study, neck: Neck): SongPath | undefined {
  const tuning = tuningFor(neck.lowest, neck.fourths).midi;
  const pitches = new Set(selectedPitches({ root: key.root, scaleId: key.scaleId, customPitches: [] }));
  // Each pitch once, on the lowest string that holds it in the form, as the form is fingered.
  const byMidi = new Map<number, { string: number; fret: number }>();
  for (const string of [6, 5, 4, 3, 2, 1]) {
    const row = study.rows.find(r => r.string === string);
    if (!row) continue;
    for (let fret = Math.max(0, row.left); fret <= Math.min(neck.frets, row.right); fret++) {
      const midi = tuning[string - 1] + fret;
      if (pitches.has(mod(midi)) && !byMidi.has(midi)) byMidi.set(midi, { string, fret });
    }
  }
  const scale = [...byMidi.keys()].sort((a, b) => a - b);
  const rootsIn = scale.filter(m => mod(m) === mod(key.root));
  if (rootsIn.length < 2) return undefined;
  const line = scale.filter(m => m >= rootsIn[0] && m <= rootsIn.at(-1)!);
  const groups = (notes: number[], size: number) => notes.slice(0, notes.length - size + 1).flatMap((_, i) => notes.slice(i, i + size));
  const order = kind === 'scale' || kind === 'legato' ? [...line, ...line.slice(0, -1).reverse()]
    : kind === 'threes' ? groups(line, 3) : kind === 'fours' ? groups(line, 4)
    : kind === 'pedal' ? line.slice(1).flatMap(m => [line[0], m])
    : kind === 'triplets' ? groups([...line].reverse(), 3)
    : [...line.slice(0, -2).flatMap((m, i) => [m, line[i + 2]])];
  const step = kind === 'pedal' ? .25 : kind === 'triplets' ? 1 / 3 : .5;
  const placed: Placed[] = order.map((midi, k) => ({ midi, ...byMidi.get(midi)!, start: onGrid(k * step), beats: k === order.length - 1 ? 2 : step }));
  // Legato: a note on the string of the one before is hammered on going up and pulled off coming down.
  if (kind === 'legato') placed.forEach((n, k) => { const before = placed[k - 1]; if (before?.string === n.string) n.tech = { kind: n.midi > before.midi ? 'hammer' : 'pull' }; });
  const perBar = 4;
  const length = Math.ceil((placed.at(-1)!.start + 2) / perBar) * perBar;
  const chords = chordsOf(`${family === 'minor' ? 'i' : 'I'}:${length}`, key.root, key.spelling);
  return pathOf(placed, chords, key, study, 92, [4, 4]);
}
