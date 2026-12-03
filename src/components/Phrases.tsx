import { useEffect, useId, useMemo, useState } from 'react';
import { chordDegree } from '../core/harmony';
import { mod, pitchName, scaleById } from '../core/music';
import type { Scale } from '../core/music';
import { heardMidi, placePhrase, RUN_KINDS, runPath } from '../core/phrase';
import type { Phrase, RunKind } from '../core/phrase';
import { PHRASES } from '../core/phrases';
import { soundingChord } from '../core/song';
import type { SongNote, SongPath } from '../core/song';
import type { State } from '../core/state';
import type { Study } from '../core/study';
import { Icon, Toggle } from './controls';
import { CHORD_PLACE, SPEEDS } from './Songs';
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
 * The Phrases tab: a run or a short line played in the key and form the atlas shows, over chords strummed in that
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

/** One group of the chooser: a button per phrase, pressed while it is chosen; pressing it again puts it away. */
function PhraseGroup({ label, items, chosen, onChoose }: { label: string; items: Item[]; chosen?: string; onChoose: (id: string) => void }) {
  const id = useId();
  return <div className="phrase-group">
    <p id={id} className="phrase-group-label">{label}</p>
    <div className="phrase-choices" role="group" aria-labelledby={id}>{items.map(i =>
      <button key={i.id} type="button" aria-pressed={i.id === chosen} onClick={() => onChoose(i.id === chosen ? '' : i.id)}>{i.title}</button>)}
    </div>
  </div>;
}

/**
 * The Phrases tab's deck: choose a run or a lick, read why it works, then listen or step through it note by note,
 * reading how each note is played and what it is to the chord under it.
 */
export function PhraseDeck({ phrases, state, scale, onShowForm }: { phrases: Phrases; state: State; scale: Scale; onShowForm: (form?: number) => void }) {
  const { items, item, path, at, chord, otherForms } = phrases;
  const note = path?.notes[at];
  const over = chord && note ? chordDegree(chord, heardMidi(note)) : undefined;
  const go = otherForms && nearest(otherForms, phrases.form ?? 1);
  const where = `${pitchName(state.root, state.spelling)} ${scale.name}${phrases.form && state.studyMode === 'position' ? `, form ${phrases.form}` : ''}`;
  return <section className="phrase-deck" aria-label="Phrases">
    <header className="phrase-intro">
      <h2>Phrases</h2>
      <p>Runs and licks in {where}, over chords strummed in the same form.</p>
    </header>
    {phrases.reason ? <p className="phrase-empty" role="status">{phrases.reason}
      {phrases.formless && <> <button type="button" className="text-button phrase-link" onClick={() => onShowForm()}>Show one form</button></>}</p>
      : <div className="phrase-layout">
        <div className="phrase-chooser">
          <PhraseGroup label="Runs" items={items.filter(i => i.run)} chosen={item?.id} onChoose={phrases.choose} />
          <PhraseGroup label="Licks" items={items.filter(i => i.phrase)} chosen={item?.id} onChoose={phrases.choose} />
        </div>
        <div className="phrase-detail">{!item
          ? <p className="phrase-empty">Choose a run or a lick to hear it here and follow it on the board.</p>
          : <>
            <h3>{item.title}</h3>
            <p className="phrase-why">{item.why}</p>
            {otherForms && go && <p className="phrase-empty" role="status">This lick lies in forms {listed(otherForms)}, where its hammers, slides and bends fall on the right strings.{' '}
              <button type="button" className="text-button phrase-link" onClick={() => onShowForm(go)}>Play it in form {go}</button></p>}
            {!path && !otherForms && <p className="phrase-empty" role="status">This one does not fit this form on a {state.frets}-fret neck. Try another form, or a longer neck in Settings.</p>}
            {path && note && <>
              <div className="phrase-transport">
                <button type="button" className="start-button" aria-pressed={phrases.running} onClick={phrases.listen}><Icon name={phrases.running ? 'stop' : 'play'} />{phrases.running ? 'Stop' : 'Listen'}</button>
                <button type="button" className="icon-button" aria-label="Previous note" disabled={at === 0} onClick={() => phrases.go(at - 1)}><Icon name="previous" /></button>
                <button type="button" className="icon-button" aria-label="Next note" disabled={at === path.notes.length - 1} onClick={() => phrases.go(at + 1)}><Icon name="next" /></button>
              </div>
              <dl className="phrase-now" role="status" aria-live={phrases.running ? 'off' : 'polite'}>
                <div><dt>Note {at + 1} of {path.notes.length}</dt>
                  <dd><strong>{pitchName(mod(note.midi), state.spelling)}</strong><span>string {note.string} · {note.fret === 0 ? 'open' : `fret ${note.fret}`}</span></dd></div>
                <div><dt>Played</dt><dd><strong>{played(note, state.spelling) || 'picked'}</strong></dd></div>
                <div><dt>{chord ? <>Over <b>{chord.symbol}</b></> : 'Over the chord'}</dt>
                  <dd>{over
                    ? <><em className={`degree-chip ${over.role ? `is-chord-tone role-${over.role}` : 'is-passing'}`}>{over.label}</em><span>{over.role ? CHORD_PLACE[over.role] : 'passing tone'}</span></>
                    : <span>no chord yet</span>}</dd></div>
              </dl>
              <div className="phrase-options">
                <label className="song-speed"><span>Speed</span>
                  <select value={phrases.speed} onChange={e => phrases.chooseSpeed(Number(e.target.value))}>{SPEEDS.map(s => <option key={s} value={s}>{s * 100}%</option>)}</select>
                </label>
                <Toggle label="Loop" checked={phrases.loop} onChange={phrases.toggleLoop} />
                <Toggle label="Chords under the line" checked={phrases.backing} onChange={phrases.toggleBacking} />
              </div>
            </>}
          </>}
        </div>
      </div>}
  </section>;
}
