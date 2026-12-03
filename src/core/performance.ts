// A stretch of a path as it is performed, in seconds: when each note is lit and picked, how long each pick rings, and
// when the chord under the melody changes. The board and the synth both follow this one timeline, so the board never
// waits on a sound to know where the music is, and muting changes only what is heard.
import { articulate } from './articulation';
import { strum } from './chord-shapes';
import { gripUnder, soundingChord } from './song';
import type { Neck, SongPath } from './song';

/** A change of pitch on a ringing string, `at` seconds after the pick, reaching `midi` over `glide` seconds (0 at once). */
export type Glide = { at: number; midi: number; glide: number };
/**
 * A melody note lit at `at`. Unless it is `silent` (ringing on from the pick before it) it is picked at `midi`, rings
 * `hold` seconds through its linked run, and its pitch follows `moves`.
 */
export type Cue = { id: string; midi: number; at: number; hold: number; moves: Glide[]; silent: boolean };
/** The chord sounding from `beat` on, reached `at` seconds in. `strum` is the grip's notes when the chords are strummed. */
export type Strike = { at: number; beat: number; strum: { midi: number; at: number }[] };
export type Performance = { cues: Cue[]; strikes: Strike[]; tail: number };

type Options = { speed: number; backing: boolean; neck: Neck; end?: number };

/** Notes `from`..`to` of a path, played at `speed`, running to beat `end` (by default the end of the last note). */
export function performance(path: SongPath, from: number, to: number, { speed, backing, neck, end }: Options): Performance {
  const notes = path.notes.slice(from, to + 1);
  const beat = 60 / (path.tempo * speed);
  const start = notes[0].start, last = notes[notes.length - 1];
  const stop = end ?? last.start + last.beats;
  const seconds = (t: number) => (t - start) * beat;
  // The chord is struck where it changes and on each bar line, as a strummed accompaniment would be.
  const beats = [...new Set([start, ...path.chords.map(c => c.start), ...path.bars])].filter(t => t >= start && t < stop).sort((a, b) => a - b);
  const strikes = beats.flatMap(t => {
    const under = path.notes.reduce((found, n, k) => n.start <= t ? k : found, 0);
    const chord = soundingChord(path, under, t);
    if (chord === null) return [];
    const grip = backing ? gripUnder(path, chord, under, neck) : undefined;
    return [{ at: seconds(t), beat: t, strum: grip ? strum(grip, seconds(t)) : [] }];
  });
  // One pick for each run of linked notes; it rings until the run's last note ends, and the notes after it light the
  // board as the string rings on into them.
  const picks = articulate(notes);
  const cues = notes.map((n, k): Cue => {
    const p = picks.findIndex(p => p.note === k), pick = picks[p];
    if (!pick) return { id: n.id, midi: n.midi, at: seconds(n.start), hold: 0, moves: [], silent: true };
    const runEnd = (picks[p + 1]?.note ?? notes.length) - 1;
    const hold = (notes[runEnd].start + notes[runEnd].beats - n.start) * beat;
    const moves = pick.moves.map(m => ({ at: m.at * beat, midi: m.midi, glide: m.glide * beat }));
    return { id: n.id, midi: pick.midi, at: seconds(n.start), hold, moves, silent: false };
  });
  return { cues, strikes, tail: (stop - last.start) * beat };
}
