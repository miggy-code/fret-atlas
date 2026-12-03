import { useEffect, useMemo, useState } from 'react';
import { chordDegree } from '../core/harmony';
import { mod, pitchName, scaleById } from '../core/music';
import { heardMidi, placePhrase, RUN_KINDS, runPath } from '../core/phrase';
import type { Phrase, RunKind } from '../core/phrase';
import { PHRASES } from '../core/phrases';
import { soundingChord } from '../core/song';
import type { SongNote, SongPath } from '../core/song';
import type { State } from '../core/state';
import type { Study } from '../core/study';
import { Icon, Toggle } from './controls';
import { SPEEDS } from './Songs';
import { pathBoard, usePathPlayer } from './usePathPlayer';

type Item = { id: string; title: string; why: string } & ({ phrase: Phrase; run?: never } | { run: RunKind; phrase?: never });

const listed = (forms: number[]) => forms.length > 1 ? `${forms.slice(0, -1).join(', ')} and ${forms.at(-1)}` : `${forms[0]}`;
// Forms wrap around the neck: form 5 sits next to form 1 an octave up.
const nearest = (forms: number[], form: number) => forms.reduce((best, f) => {
  const gap = (f: number) => Math.min(Math.abs(f - form), 5 - Math.abs(f - form));
  return gap(f) < gap(best) ? f : best;
});

/** How a note is played, said in words for the status line. */
function played(note: SongNote, spelling: State['spelling']) {
  const tech = note.tech;
  if (!tech) return '';
  if (tech.kind === 'bend') return `bent up to ${pitchName(mod(heardMidi(note)), spelling)}${tech.release ? ' and back' : ''}`;
  return { hammer: 'hammer-on', pull: 'pull-off', slide: 'slide', 'slide-in': 'slide in' }[tech.kind];
}

/**
 * Phrases in Explore: a run or a short line played in the key and form the atlas shows, over chords strummed in that
 * form. It draws on the board like a song does, but never takes the board over or changes the saved view.
 */
export function usePhrases(state: State, study: Study | undefined, sound: boolean, active: boolean) {
  const [id, setId] = useState('');
  const [speed, setSpeed] = useState<number>(1);
  const [backing, setBacking] = useState(true);
  const [loop, setLoop] = useState(false);
  const family = scaleById(state.scaleId).family;
  const items = useMemo<Item[]>(() => family ? [
    ...RUN_KINDS.map(r => ({ id: `run-${r.kind}`, title: r.title, why: r.why, run: r.kind })),
    ...PHRASES.filter(p => p.family === family).map(p => ({ id: p.id, title: p.title, why: p.why, phrase: p })),
  ] : [], [family]);
  const item = items.find(i => i.id === id);
  // A phrase is played in one form, so it needs Position view and a scale of the minor or major family.
  const reason = !family ? 'Phrases are written for the minor and major families: choose a pentatonic, blues or diatonic scale.'
    : state.studyMode !== 'position' || !study ? 'Phrases play inside one form.' : '';
  // Away from Position the panel offers the one click that brings a form back.
  const formless = !!family && state.studyMode !== 'position';
  // A lick played with hammers, pulls or slides lies in the forms it names; in another form it is not placed.
  const otherForms = item?.phrase?.forms && study && !item.phrase.forms.includes(study.form) ? item.phrase.forms : undefined;
  const neck = useMemo(() => ({ frets: state.frets, lowest: state.lowest, fourths: state.fourths }), [state.frets, state.lowest, state.fourths]);
  const path: SongPath | undefined = useMemo(() => {
    if (!item || reason || !study || !family || otherForms) return undefined;
    const key = { root: state.root, scaleId: state.scaleId, spelling: state.spelling };
    return item.phrase ? placePhrase(item.phrase, key, study, neck) : runPath(item.run, key, family, study, neck);
    // The study is rebuilt with the view; its id says when it is another form.
  }, [item, reason, otherForms, study?.id, family, state.root, state.scaleId, state.spelling, neck]);
  const player = usePathPlayer(path, neck, { sound, speed, backing, loop, loopEnd: () => path?.length });
  useEffect(() => { player.reset(); }, [path]);
  useEffect(() => { if (!active) player.stop(); }, [active]);
  const at = path ? Math.min(player.cursor, path.notes.length - 1) : 0;
  const board = useMemo(() => path && active ? pathBoard(path, at, player.struckAt, player.strikes, neck) : undefined,
    [path, active, at, player.struckAt, player.strikes, neck]);
  const sounding = path ? soundingChord(path, at, player.struckAt) : null;

  return {
    items, item, path, board, at, reason, formless, otherForms, form: study?.form, speed, backing, loop, running: player.running,
    chord: path && sounding !== null ? path.chords[sounding].chord : undefined,
    choose: (next: string) => { player.stop(); setId(next); },
    listen: () => {
      if (!path) return;
      if (player.running) { player.stop(); return; }
      player.play(loop || at >= path.notes.length - 1 ? 0 : at, path.notes.length - 1, true, loop);
    },
    go: player.go,
    chooseSpeed: (value: number) => { player.stop(); setSpeed(value); },
    toggleBacking: () => { player.stop(); setBacking(on => !on); },
    toggleLoop: () => setLoop(on => !on),
  };
}

export type Phrases = ReturnType<typeof usePhrases>;

/** The Phrases panel in the Explore deck: pick a run or phrase, read why it works, then listen or step through it. */
export function PhrasePanel({ phrases, state, onShowForm }: { phrases: Phrases; state: State; onShowForm: (form?: number) => void }) {
  const { items, item, path, at, chord, otherForms } = phrases;
  const note = path?.notes[at];
  const over = chord && note ? chordDegree(chord, heardMidi(note)) : undefined;
  const how = note ? played(note, state.spelling) : '';
  const go = otherForms && nearest(otherForms, phrases.form ?? 1);
  return <section className="phrase-panel" aria-label="Phrases">
    <header>
      <h2>Phrases</h2>
      <p>Lines that sound good in this form, over chords strummed in it.</p>
    </header>
    {phrases.reason ? <p className="phrase-empty" role="status">{phrases.reason}
      {phrases.formless && <> <button type="button" className="text-button" onClick={() => onShowForm()}>Show one form</button></>}</p> : <>
      <label className="phrase-pick"><span>Phrase</span>
        <select aria-label="Phrase" value={item?.id ?? ''} onChange={e => phrases.choose(e.target.value)}>
          <option value="">Off</option>
          <optgroup label="Runs">{items.filter(i => i.run).map(i => <option key={i.id} value={i.id}>{i.title}</option>)}</optgroup>
          <optgroup label="Phrases">{items.filter(i => i.phrase).map(i => <option key={i.id} value={i.id}>{i.title}</option>)}</optgroup>
        </select>
      </label>
      {item && <p className="phrase-why">{item.why}</p>}
      {otherForms && go && <p className="phrase-empty" role="status">This lick lies in forms {listed(otherForms)}, where its hammers, slides and bends fall on the right strings.{' '}
        <button type="button" className="text-button" onClick={() => onShowForm(go)}>Play it in form {go}</button></p>}
      {item && !path && !otherForms && <p className="phrase-empty" role="status">This one does not fit this form on a {state.frets}-fret neck. Try another form, or a longer neck in Settings.</p>}
      {path && note && <>
        <div className="song-transport">
          <button type="button" className="start-button" aria-pressed={phrases.running} onClick={phrases.listen}><Icon name={phrases.running ? 'stop' : 'play'} />{phrases.running ? 'Stop' : 'Listen'}</button>
          <button type="button" className="icon-button" aria-label="Previous note" disabled={at === 0} onClick={() => phrases.go(at - 1)}><Icon name="previous" /></button>
          <button type="button" className="icon-button" aria-label="Next note" disabled={at === path.notes.length - 1} onClick={() => phrases.go(at + 1)}><Icon name="next" /></button>
          <p className="phrase-now" role="status" aria-live={phrases.running ? 'off' : 'polite'}>
            Note {at + 1} of {path.notes.length}{how && <> · <b>{how}</b></>}
            {chord && <> · over <b>{chord.symbol}</b>{over && <> · the {over.role ? `chord ${over.role === 'color' ? 'tone' : over.role}` : 'passing'} <em>{over.label}</em></>}</>}
          </p>
        </div>
        <div className="phrase-options">
          <label className="song-speed"><span>Speed</span>
            <select value={phrases.speed} onChange={e => phrases.chooseSpeed(Number(e.target.value))}>{SPEEDS.map(s => <option key={s} value={s}>{s * 100}%</option>)}</select>
          </label>
          <Toggle label="Loop" checked={phrases.loop} onChange={phrases.toggleLoop} />
          <Toggle label="Chords under the line" checked={phrases.backing} onChange={phrases.toggleBacking} />
        </div>
      </>}
    </>}
  </section>;
}
