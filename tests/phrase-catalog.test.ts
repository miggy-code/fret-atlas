// The rules every phrase in the catalog keeps, in all twelve keys of its family and every form above the nut, checked
// here so a phrase added later keeps them too. What is heard is what is drawn: the phrase lies in the form and every
// chord under it has a grip there. A pentatonic form leaves out two notes of the key (♭6 and 2 in minor, 4 and 7 in
// major); those, as melody or chord tones, may lie a fret past the form, where the hand reaches them, as for songs. And it sounds like it belongs: the melody holds a tone of each chord as the chord
// arrives, ends on the last chord's root or third, and keeps to the key, leaving the pentatonic only for a passing note
// on a weak beat or a tone of the chord sounding. The one note from outside the key is the blue note (♭5 in minor, ♭3
// in major), and only in passing, on a weak beat. A hammer, pull or slide keeps its two notes on one string, a bend is
// fretted on the top four strings, and the rules on pitch hear a bend at its target. A phrase played with those may name
// the forms it is written for; it must fit every one of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placePhrase, RUN_KINDS, runPath } from '../src/core/phrase';
import { PHRASES } from '../src/core/phrases';
import { mod } from '../src/core/music';
import { heardMidi } from '../src/core/song';
import { gripUnder } from '../src/core/song';
import type { SongPath } from '../src/core/song';
import { defaultState } from '../src/core/state';
import { studyChoices } from '../src/core/study';
import type { Study } from '../src/core/study';

const neck = { frets: 22, lowest: 0, fourths: false };
const SCALE = { minor: 'minor-pentatonic', major: 'major-pentatonic' } as const;
const PENTATONIC = { minor: [0, 3, 5, 7, 10], major: [0, 2, 4, 7, 9] };
const PARENT = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11] };
const BLUE = { minor: 6, major: 3 };
const forms = (root: number, family: 'minor' | 'major') =>
  studyChoices({ ...defaultState(), frets: 22, root, scaleId: SCALE[family], studyMode: 'position' })
    .filter(s => s.anchor > 0 && s.anchor <= 12 && s.rows.every(r => r.right - r.left >= 2));

const past = (study: Study, string: number, fret: number) => { const row = study.rows.find(r => r.string === string)!; return Math.max(0, row.left - fret, fret - row.right); };
function drawnAsHeard(path: SongPath, study: Study, name: string) {
  const scale = PENTATONIC[path.scaleId === SCALE.minor ? 'minor' : 'major'].map(s => mod(path.root + s));
  for (const n of path.notes) {
    if (n.tech && ['hammer', 'pull', 'slide'].includes(n.tech.kind)) assert.equal(n.string, path.notes[n.index - 1].string, `${name}: note ${n.index + 1} is played on the string of the note before`);
    if (n.tech?.kind === 'bend') assert.ok(n.string <= 4, `${name}: note ${n.index + 1} is bent on one of the top four strings`);
    if (n.tech?.kind === 'slide-in') assert.ok(n.fret + n.tech.from >= 1, `${name}: note ${n.index + 1} slides in from a fret`);
    const reach = past(study, n.string, n.fret), inScale = scale.includes(mod(n.midi));
    assert.ok(reach === 0 || (reach === 1 && !inScale), `${name}: note ${n.index + 1} (${n.id}) lies in the form, or a fret past it for a note the scale lacks`);
    assert.equal(n.stretch, reach > 0, `${name}: note ${n.index + 1} is drawn as a stretch only when it reaches past the form`);
  }
  for (const chord of path.chords) {
    const under = path.notes.reduce((last, n, k) => n.start <= chord.start ? k : last, 0);
    const grip = gripUnder(path, chord.index, under, neck);
    assert.ok(grip, `${name}: ${chord.chord.symbol} has a grip`);
    for (const g of grip.notes) {
      const reach = past(study, g.string, g.fret), inScale = scale.includes(mod(g.midi));
      assert.ok(reach === 0 || (reach === 1 && !inScale), `${name}: ${chord.chord.symbol} is held in the form, a fret past it only for a note the scale lacks (${g.string}:${g.fret})`);
    }
  }
}

test('the catalog has phrases in both families, each saying why it works', () => {
  for (const family of ['minor', 'major'] as const) assert.ok(PHRASES.filter(p => p.family === family).length >= 6, family);
  assert.ok(PHRASES.some(p => /\b[iIvV]+5\b/.test(p.chords)), 'rock phrases over power chords');
  assert.ok(PHRASES.some(p => p.melody.includes('/3')), 'phrases in triplets');
  assert.ok(PHRASES.some(p => p.family === 'minor' && p.melody.includes('♭5')) && PHRASES.some(p => p.family === 'major' && /♭3/.test(p.melody)), 'blue notes in both families');
  for (const mark of [/(^| )h/, /(^| )p/, /(^| )[/\\]/, /\db/]) assert.ok(PHRASES.some(p => mark.test(p.melody)), `phrases use ${mark}`);
  for (const phrase of PHRASES) if (phrase.forms) assert.ok(phrase.forms.length && phrase.forms.every(f => f >= 1 && f <= 5), `${phrase.title} names forms 1 to 5`);
  assert.equal(new Set(PHRASES.map(p => p.id)).size, PHRASES.length, 'ids are unique');
  for (const phrase of PHRASES) assert.ok(phrase.why.length > 20, `${phrase.title} says why it works`);
});

for (const phrase of PHRASES) test(`${phrase.title}: fits every form it is written for, and sounds like it belongs`, () => {
  for (let root = 0; root < 12; root++) for (const study of forms(root, phrase.family).filter(s => !phrase.forms || phrase.forms.includes(s.form))) {
    const name = `${phrase.title} in key ${root}, form ${study.form} at fret ${study.anchor}`;
    const path = placePhrase(phrase, { root, scaleId: SCALE[phrase.family] }, study, neck);
    assert.ok(path, `${name}: fits inside the form`);
    drawnAsHeard(path, study, name);
    const degree = (midi: number) => mod(midi - root);
    for (const chord of path.chords) {
      const sounding = path.notes.find(n => n.start <= chord.start && n.start + n.beats > chord.start);
      assert.ok(sounding, `${name}: a note sounds as ${chord.chord.symbol} arrives`);
      assert.ok(chord.chord.tones.some(t => t.pitch === mod(heardMidi(sounding))), `${name}: the note as ${chord.chord.symbol} arrives is one of its tones`);
    }
    const last = path.notes.at(-1)!, lastChord = path.chords.at(-1)!.chord;
    assert.ok(lastChord.tones.some(t => (t.role === 'root' || t.role === 'third') && t.pitch === mod(heardMidi(last))), `${name}: ends on the root or third of ${lastChord.symbol}`);
    for (const note of path.notes) {
      if (note.tech?.kind === 'bend') assert.ok(PARENT[phrase.family].includes(degree(note.midi)), `${name}: note ${note.index + 1} is bent from a note of the key`);
      const n = { ...note, midi: heardMidi(note) };
      const weak = n.start % 2 !== 0;
      if (degree(n.midi) === BLUE[phrase.family]) { assert.ok(weak, `${name}: note ${n.index + 1}, the blue note, passes on a weak beat`); continue; }
      assert.ok(PARENT[phrase.family].includes(degree(n.midi)), `${name}: note ${n.index + 1} is in the key`);
      if (PENTATONIC[phrase.family].includes(degree(n.midi))) continue;
      const chord = n.chord === null ? undefined : path.chords[n.chord].chord;
      assert.ok(weak || chord?.tones.some(t => t.pitch === mod(n.midi)), `${name}: note ${n.index + 1}, outside the pentatonic, passes on a weak beat or is a chord tone`);
    }
  }
});

test('every run fits every form of every key, over a chord held inside it', () => {
  for (const family of ['minor', 'major'] as const) for (let root = 0; root < 12; root++) for (const study of forms(root, family))
    for (const { kind } of RUN_KINDS) {
      const name = `${kind} run, ${family} key ${root}, form ${study.form} at fret ${study.anchor}`;
      const path = runPath(kind, { root, scaleId: SCALE[family] }, family, study, neck);
      assert.ok(path, `${name}: fits`);
      drawnAsHeard(path, study, name);
    }
});
