import { useEffect, useRef, useState } from 'react';
import type { Cue, Strike } from '../core/performance';
import { pluck } from './audio';

const STEP = .2;
const BACKING_LEVEL = .3;

type Handlers = { onDone?: () => void; onCue?: (index: number) => void; strikes?: Strike[]; onStrike?: (strike: Strike) => void };

/**
 * Plays notes at given times, reporting which one is sounding so the board can light it. The board's timers and the
 * sounds are kept apart: muting silences what is queued and leaves the run going, and the board never waits on a sound.
 */
export function usePlayback(sound: boolean) {
  const [playback, setPlayback] = useState<{ kind: 'idle' } | { kind: 'running'; playing: string | null }>({ kind: 'idle' });
  const timers = useRef<(() => void)[]>([]);
  const sounds = useRef<(() => void)[]>([]);
  // Read when a run is scheduled, so a loop that comes round after a change of sound follows it.
  const audible = useRef(sound);
  audible.current = sound;
  const silence = () => { sounds.current.forEach(cancel => cancel()); sounds.current = []; };
  const stop = () => { timers.current.forEach(cancel => cancel()); timers.current = []; silence(); setPlayback({ kind: 'idle' }); };
  const after = (seconds: number, run: () => void) => { const timer = setTimeout(run, seconds * 1000); timers.current.push(() => clearTimeout(timer)); };
  useEffect(() => stop, []);
  useEffect(() => { if (!sound) silence(); }, [sound]);

  /**
   * `at` is seconds from now; the run ends `tail` seconds after the last note starts. `onCue` runs as each note is
   * reached, `onStrike` at each chord change, strummed or not. `onDone` runs only if the run finishes.
   */
  function schedule(cues: Cue[], tail: number, { onDone, onCue, strikes = [], onStrike }: Handlers = {}) {
    stop();
    if (!cues.length) return;
    setPlayback({ kind: 'running', playing: null });
    if (audible.current) {
      strikes.forEach(strike => strike.strum.forEach(note => sounds.current.push(pluck(note.midi, note.at, BACKING_LEVEL))));
      cues.forEach(cue => { if (!cue.silent) sounds.current.push(pluck(cue.midi, cue.at, .85, cue.moves, cue.hold)); });
    }
    if (onStrike) strikes.forEach(strike => after(strike.at, () => onStrike(strike)));
    cues.forEach((cue, i) => after(cue.at, () => { setPlayback({ kind: 'running', playing: cue.id }); onCue?.(i); }));
    // The last notes may still ring as a loop comes round; only the timers are done.
    after(cues[cues.length - 1].at + tail, () => { setPlayback({ kind: 'idle' }); timers.current = []; sounds.current = []; onDone?.(); });
  }

  /** A run of notes up and back down at a steady pace. */
  function play(notes: { id: string; midi: number }[], onDone?: () => void) {
    const run = [...notes, ...notes.slice(0, -1).reverse()];
    schedule(run.map((note, i) => ({ ...note, at: i * STEP, hold: 0, moves: [], silent: false })), STEP + .15, { onDone });
  }
  return { playing: playback.kind === 'running' ? playback.playing : null, running: playback.kind === 'running', play, schedule, stop };
}
