import { useMemo, useState } from 'react';
import { describeNote, noteAt, parseNoteId } from '../core/music';
import type { Scale, Tuning } from '../core/music';
import type { Shape } from '../core/shapes';
import type { State } from '../core/state';
import { tuningOf } from '../core/study';
import type { Study } from '../core/study';
import { BoardLegend } from './BoardLegend';
import { ChordDiagram } from './ChordDiagram';
import type { useDrill } from './Drill';
import { Fretboard } from './Fretboard';
import type { SongBoard } from './Songs';

interface Props {
  /** The view drawn: the atlas's, or the song's while one is open. */
  view: State;
  shapes: Shape[];
  study: Study | undefined;
  ghosts: Study[];
  scale: Scale;
  fitNeck: boolean;
  /** A running drill: the board hides every hint that would give the answer away, and a tap answers it. */
  drill?: ReturnType<typeof useDrill>;
  /** A song or phrase on the board, and the chord the legend names for it. */
  melody?: SongBoard;
  legend?: { chord?: string; grip?: { shape?: string } };
  /** The note a playing form is on. */
  playing: string | null;
  onMark: (id: string) => void;
}

/** The neck and what reads with it right under it: the chord being played, the legend and the note under the pointer. */
export function StudioBoard({ view, shapes, study, ghosts, scale, fitNeck, drill, melody, legend, playing, onMark }: Props) {
  const [inspected, setInspected] = useState<string | null>(null);
  const drilling = !!drill;
  // A drill starts with nothing inspected, and inspects nothing while it runs.
  if (drilling && inspected) setInspected(null);
  const board = useMemo<State>(() => drilling
    ? { ...view, skeleton: false, ghostForms: false, triad: 'off', marks: [], isolatedTones: [], wholeMap: false, context: false }
    : view, [view, drilling]);
  return <Fretboard state={board} shapes={drill ? [] : shapes} study={study} ghosts={ghosts} fitNeck={fitNeck} drill={drill?.view}
    song={melody} playing={melody ? melody.current : playing}
    onMark={drill ? drill.tap : onMark} onInspect={drill ? () => {} : setInspected}>
    {!drill && <div className="board-footer">
      {!melody?.recalling && melody?.chord?.grip && <ChordDiagram symbol={melody.chord.symbol} grip={melody.chord.grip} leftHanded={view.leftHanded} />}
      <BoardLegend state={view} shapes={shapes} scale={scale} song={legend} />
      <NoteInspector inspected={inspected} state={view} tuning={tuningOf(view)} scale={scale} />
    </div>}
  </Fretboard>;
}

type InspectorProps = { inspected: string | null; state: State; tuning: Tuning; scale: Scale };

/** Names the note under the pointer (or the last one tapped), and says how to mark one while nothing is chosen. */
function NoteInspector({ inspected, state, tuning, scale }: InspectorProps) {
  const [string, fret] = inspected ? parseNoteId(inspected) : [];
  const note = inspected ? describeNote(noteAt(inspected, tuning), state.root, scale, state.spelling) : undefined;
  return <div className="note-inspector" role="status" aria-live="polite">{note
    ? <>
      <strong>{note.name}<small>{note.octave}</small></strong><span>Degree {note.interval}</span><span>String {string} · {fret === 0 ? 'Open' : `Fret ${fret}`}</span>
      {state.marks.includes(inspected!) && <em>Marked</em>}
    </>
    : <>
      <span className="pointer-hint">Hover a note for its name. Click to mark it.</span>
      <span className="touch-hint">Tap a note to mark it.</span>
      <span className="keyboard-hint"><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> move <span>·</span> <kbd>enter</kbd> mark</span>
    </>}</div>;
}
