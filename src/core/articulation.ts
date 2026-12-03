// How a run of notes is sounded on a string: which notes are picked, and how the pitch of a ringing string moves after
// the pick (a hammer-on, pull-off, slide or bend changes the pitch without picking again). Pure, in beats, so the
// player and the tests read the same thing.
import { linked } from './phrase';
import type { SongNote } from './song';

/** A pitch change on a ringing string: it starts `at` beats after the pick and reaches `midi` after `glide` beats. */
export type Move = { at: number; midi: number; glide: number };
/** One pick: of `notes[note]`, at that note's start, at `midi`, with the moves that follow it. */
export type Pluck = { note: number; at: number; midi: number; moves: Move[] };

// A slide takes a quarter beat to arrive, or half the note it leaves if that is shorter; a bend takes a third of its note, at most half a beat.
const SLIDE = .25, BEND = .5;

/** The picks a run of notes needs. A linked note rings on from the pick before it, unless it starts the run. */
export function articulate(notes: readonly SongNote[]): Pluck[] {
  const plucks: Pluck[] = [];
  notes.forEach((note, k) => {
    const chain = plucks.at(-1), tech = note.tech;
    if (k > 0 && chain && linked(tech)) {
      const from = note.start - chain.at;
      if (tech!.kind === 'slide') {
        const glide = Math.min(notes[k - 1].beats / 2, SLIDE);
        chain.moves.push({ at: from - glide, midi: note.midi, glide });
      } else chain.moves.push({ at: from, midi: note.midi, glide: 0 });
      return;
    }
    const pluck: Pluck = { note: k, at: note.start, midi: note.midi, moves: [] };
    if (tech?.kind === 'slide-in') {
      pluck.midi = note.midi + tech.from;
      pluck.moves.push({ at: 0, midi: note.midi, glide: Math.min(note.beats / 2, SLIDE) });
    } else if (tech?.kind === 'bend') {
      const glide = Math.min(note.beats / 3, BEND);
      pluck.moves.push({ at: 0, midi: note.midi + tech.semitones, glide });
      if (tech.release) pluck.moves.push({ at: note.beats - glide, midi: note.midi, glide });
    }
    plucks.push(pluck);
  });
  return plucks;
}
