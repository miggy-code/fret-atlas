import test from 'node:test';
import assert from 'node:assert/strict';
import { chordsOf, placePhrase, runPath } from '../src/core/phrase';
import type { Phrase } from '../src/core/phrase';
import { mod, noteId } from '../src/core/music';
import type { ScaleId } from '../src/core/music';
import { defaultState } from '../src/core/state';
import { inStudy, studyChoices } from '../src/core/study';

const neck = { frets: 22, lowest: 0, fourths: false };
const formOf = (root: number, scaleId: ScaleId, form: number, anchor: number) =>
  studyChoices({ ...defaultState(), frets: 22, root, scaleId, studyMode: 'position' }).find(s => s.form === form && s.anchor === anchor)!;
const A_MINOR = { root: 9, scaleId: 'minor-pentatonic' } as const;
const phrase = (melody: string, chords = 'i:4'): Phrase => ({ id: 't', title: 'T', why: '', family: 'minor', tempo: 80, meter: [4, 4], chords, melody });

test('Roman numerals name the chords of the key they are read in', () => {
  const symbols = (text: string, root: number) => chordsOf(text, root).map(c => [mod(c.chord.root), c.chord.kind, c.start, c.beats]);
  assert.deepEqual(symbols('i:4 ♭VI:2 ♭VII:2', 9), [[9, 'm', 0, 4], [5, '', 4, 2], [7, '', 6, 2]], 'Am F G in A minor');
  assert.deepEqual(symbols('I:2 IV:2 V7:2 vii°:1 ii7:1', 0), [[0, '', 0, 2], [5, '', 2, 2], [7, '7', 4, 2], [11, 'dim', 6, 1], [2, 'm7', 7, 1]]);
});

test('a phrase is placed at the octave where every note lies in the form, and fingered inside it', () => {
  const study = formOf(9, 'minor-pentatonic', 1, 5);
  const path = placePhrase(phrase('1:.5 ♭3:.5 4:.5 5:.5 ♭7:.5 1\':.5 ♭7:1'), A_MINOR, study, neck)!;
  assert.ok(path);
  assert.deepEqual(path.notes.map(n => n.midi), [45, 48, 50, 52, 55, 57, 55], 'from the A on the low E string, the lowest root in the form');
  assert.equal(path.notes[0].id, noteId(6, 5));
  assert.ok(path.notes.every(n => inStudy(n.string, n.fret, study) && n.segment === 0 && !n.stretch));
  assert.deepEqual(path.notes.map(n => n.start), [0, .5, 1, 1.5, 2, 2.5, 3]);
  assert.equal(path.segments.length, 1);
  assert.equal(path.segments[0].study, study);
  assert.equal(path.length, 4);
});

test('a note below the root and a rest place and time as written', () => {
  const study = formOf(9, 'minor-pentatonic', 1, 5);
  const path = placePhrase(phrase('5,:1 r:1 1:2'), A_MINOR, study, neck)!;
  assert.deepEqual(path.notes.map(n => [n.midi, n.start, n.beats]), [[52, 0, 1], [57, 2, 2]], 'the E below the A, then a rest, then the A');
});

test('a phrase wider than the form does not fit it', () => {
  assert.equal(placePhrase(phrase('1:1 1\':1 1\'\':1 1\'\'\':1'), A_MINOR, formOf(9, 'minor-pentatonic', 1, 5), neck), undefined);
});

test('each note carries the chord sounding when it starts, and the bars fall every four beats', () => {
  const path = placePhrase(phrase('1:2 4:2 5:4', 'i:2 iv:2 v:4'), A_MINOR, formOf(9, 'minor-pentatonic', 1, 5), neck)!;
  assert.deepEqual(path.chords.map(c => c.chord.symbol), ['Am', 'Dm', 'Em']);
  assert.deepEqual(path.notes.map(n => n.chord), [0, 1, 2]);
  assert.deepEqual(path.bars, [0, 4]);
  assert.equal(path.root, 9);
  assert.equal(path.scaleId, 'minor-pentatonic');
});

test('a run climbs the form from its lowest root to its highest, each note once, and the patterns end on that root', () => {
  const study = formOf(9, 'minor-pentatonic', 1, 5);
  const up = runPath('scale', A_MINOR, 'minor', study, neck)!;
  const top = up.notes.reduce((high, n) => n.midi > high.midi ? n : high);
  const climb = up.notes.slice(0, up.notes.indexOf(top) + 1);
  assert.equal(mod(climb[0].midi), 9);
  assert.equal(mod(top.midi), 9);
  assert.ok(climb.every((n, k) => !k || n.midi > climb[k - 1].midi), 'climbing');
  assert.deepEqual(climb.map(n => n.midi), [45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69]);
  assert.equal(up.notes.at(-1)!.midi, 45, 'and back down to the root it started on');
  assert.ok(up.notes.every(n => inStudy(n.string, n.fret, study)));
  assert.deepEqual(up.chords.map(c => c.chord.symbol), ['Am']);
  for (const kind of ['threes', 'fours', 'thirds'] as const) {
    const run = runPath(kind, A_MINOR, 'minor', study, neck)!;
    assert.equal(run.notes[0].midi, 45, `${kind} starts on the root`);
    assert.equal(run.notes.at(-1)!.midi, 69, `${kind} ends on the top root`);
  }
  assert.deepEqual(runPath('threes', A_MINOR, 'minor', study, neck)!.notes.slice(0, 6).map(n => n.midi), [45, 48, 50, 48, 50, 52]);
  assert.deepEqual(runPath('thirds', A_MINOR, 'minor', study, neck)!.notes.slice(0, 4).map(n => n.midi), [45, 50, 48, 52]);
});

test('power chords are numerals too, and a beat can be a fraction, as triplets are', () => {
  const chords = chordsOf('i5:2 ♭VI5:2 ♭VII5:4', 9).map(c => [mod(c.chord.root), c.chord.kind, c.chord.quality]);
  assert.deepEqual(chords, [[9, '5', 'power'], [5, '5', 'power'], [7, '5', 'power']]);
  const path = placePhrase(phrase("1':1/3 ♭7:1/3 5:1/3 1':1/3 ♭7:1/3 5:1/3 1:2", 'i5:4'), A_MINOR, formOf(9, 'minor-pentatonic', 1, 5), neck)!;
  assert.deepEqual(path.notes.map(n => n.start), [0, 1 / 3, 2 / 3, 1, 4 / 3, 5 / 3, 2], 'starts land exactly on the beat after each three');
  assert.equal(path.length, 4);
});

test('the rock runs: a pedal on the root under a climbing line, and triplets falling from the top root', () => {
  const study = formOf(9, 'minor-pentatonic', 1, 5);
  const pedal = runPath('pedal', A_MINOR, 'minor', study, neck)!;
  assert.deepEqual(pedal.notes.slice(0, 6).map(n => n.midi), [45, 48, 45, 50, 45, 52], 'the root between every note of the climb');
  assert.equal(pedal.notes.at(-1)!.midi, 69);
  assert.equal(pedal.notes[1].start, .25, 'in sixteenths');
  const falling = runPath('triplets', A_MINOR, 'minor', study, neck)!;
  assert.deepEqual(falling.notes.slice(0, 6).map(n => n.midi), [69, 67, 64, 67, 64, 62], 'three down, step back, three down');
  assert.equal(falling.notes.at(-1)!.midi, 45, 'down to the lowest root');
  assert.ok(Math.abs(falling.notes[1].start - 1 / 3) < 1e-9, 'in triplets');
});
