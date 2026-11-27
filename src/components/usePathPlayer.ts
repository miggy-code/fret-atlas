import { useRef, useState } from 'react';
import { strum as strumGrip } from '../core/chord-shapes';
import type { Grip } from '../core/chord-shapes';
import type { ChordTone } from '../core/harmony';
import { chordInForm, gripUnder, soundingChord } from '../core/song';
import type { Neck, SongPath } from '../core/song';
import { pluck } from './audio';
import { usePlayback } from './usePlayback';
import type { Backing } from './usePlayback';

/**
 * What the board draws for a melody on a path (a song or a phrase). Listening or stepping: the current form's melody
 * notes, the next few notes ahead and the tones of the chord sounding, where the hand can reach them. Recalling: only
 * the notes already played back.
 */
export type SongBoard = {
  notes: string[]; ahead: string[]; current: string | null; next: string | null; stretch: string[]; miss: string | null; recalling: boolean;
  /** The next few notes by position, each numbered with the first step (1 = next) that plays it. */
  steps: Record<string, number>;
  /** `relabel` names every note on the board from this chord's root instead of from the key. */
  /** `grip` is the one strummed and drawn; `strikes` counts its strums, so the board can flash each one. */
  chord?: { root: number; tones: Record<string, ChordTone>; relabel: boolean; symbol: string; grip?: Grip; strikes: number };
};

const AHEAD = 4;
// The backing strums exactly the grip drawn on the board, its low string leading. A chord with no grip is not strummed:
// nothing is heard that the board does not show.
const strum = (grip: Grip | undefined, at: number, beat?: number): Backing[] => grip ? strumGrip(grip, at).map((b, i) => ({ ...b, strike: i === 0 ? beat : undefined })) : [];

/**
 * The board for a path with the cursor on note `at`: the notes of its form, the few ahead, and the chord sounding
 * (`struckAt`, a beat a chord was struck on while the note still rang, or the note's own) with the grip that is strummed.
 */
export function pathBoard(path: SongPath, at: number, struckAt: number | null, strikes: number, neck: Neck, relabel = false): SongBoard {
  const note = path.notes[at], segment = path.segments[note.segment];
  const ids = path.notes.slice(segment.from, segment.to + 1);
  const sounding = soundingChord(path, at, struckAt);
  const chord = sounding === null ? undefined : path.chords[sounding];
  return {
    notes: [...new Set(ids.map(n => n.id))],
    ahead: path.notes.slice(at, at + AHEAD + 1).map(n => n.id).filter((id, k, all) => id !== all[k - 1]),
    current: note.id,
    next: path.notes[at + 1]?.id ?? null,
    steps: path.notes.slice(at + 1, at + AHEAD + 1).reduceRight<Record<string, number>>((steps, n, k) => ({ ...steps, [n.id]: k + 1 }), {}),
    stretch: [...new Set(ids.filter(n => n.stretch).map(n => n.id))],
    miss: null, recalling: false,
    chord: chord && {
      root: chord.chord.root, relabel, symbol: chord.chord.symbol, strikes,
      tones: Object.fromEntries(chordInForm(chord.chord, segment.study, neck, path).map(p => [p.id, p.tone])),
      // The grip in the form the melody is in: what the backing strums, so what is heard is what is drawn.
      grip: gripUnder(path, chord.index, at, neck),
    },
  };
}

type Options = { sound: boolean; speed: number; backing: boolean; loop: boolean; loopEnd?: (from: number) => number | undefined };

/**
 * Plays a path in time with its chords strummed under it, or steps through it a note at a time. The cursor, the chord
 * struck and the count of strums are what the board needs to draw what is heard.
 */
export function usePathPlayer(path: SongPath | undefined, neck: Neck, { sound, speed, backing, loop, loopEnd }: Options) {
  const [cursor, setCursor] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [struckAt, setStruckAt] = useState<number | null>(null);
  const playback = usePlayback(sound);
  const looping = useRef(loop);
  looping.current = loop;
  // The grip struck is the one the board shows under that note.
  const gripAt = (chord: number, note: number) => path ? gripUnder(path, chord, note, neck) : undefined;

  /** Plays notes `from`..`to` in time. The cursor follows unless the board must stay as it is (hearing a phrase to recall). */
  function play(from: number, to: number, follow: boolean, again = false) {
    if (!path) return;
    setStruckAt(null);
    const notes = path.notes.slice(from, to + 1);
    const beat = 60 / (path.tempo * speed);
    const start = notes[0].start;
    // A loop runs to where it would start again, so it comes round in time.
    const end = (again ? loopEnd?.(from) : undefined) ?? notes[notes.length - 1].start + notes[notes.length - 1].beats;
    // The chord is struck where it changes and on each bar line, as a strummed accompaniment would be.
    const strikeAt = [...new Set([start, ...path.chords.map(c => c.start), ...path.bars])].filter(t => t >= start && t < end).sort((a, b) => a - b);
    const chords = backing ? strikeAt.flatMap(t => {
      const under = path.notes.reduce((last, n, k) => n.start <= t ? k : last, 0);
      const struck = soundingChord(path, under, t);
      return struck !== null ? strum(gripAt(struck, under), (t - start) * beat, t) : [];
    }) : [];
    playback.schedule(notes.map(n => ({ id: n.id, midi: n.midi, at: (n.start - start) * beat })), (end - notes[notes.length - 1].start) * beat,
      () => { if (again && looping.current) play(from, to, follow, true); }, follow ? k => setCursor(from + k) : undefined, chords, struck => { setStruckAt(struck); setStrikes(n => n + 1); });
  }

  /** Moves to a note and sounds it, with its chord strummed quietly under it so the ear gets the relation the labels spell out. */
  function go(index: number) {
    if (!path) return;
    playback.stop();
    setStruckAt(null);
    const next = Math.max(0, Math.min(path.notes.length - 1, index));
    setCursor(next);
    if (sound) pluck(path.notes[next].midi, 0, 1);
    const under = path.notes[next].chord;
    const strummed = sound && backing && under !== null ? strum(gripAt(under, next), 0) : [];
    strummed.forEach(b => pluck(b.midi, b.at, .22));
    if (strummed.length) setStrikes(n => n + 1);
  }

  return {
    cursor, setCursor, strikes, struckAt, running: playback.running, playing: playback.playing, play, go,
    stop: playback.stop,
    /** Stops and puts the cursor back at the first note, for a new path. */
    reset: () => { playback.stop(); setStruckAt(null); setCursor(0); },
  };
}
