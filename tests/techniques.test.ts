import test from 'node:test';
import assert from 'node:assert/strict';
import { articulate } from '../src/core/articulation';
import { heardMidi, placePhrase, runPath } from '../src/core/phrase';
import type { Phrase } from '../src/core/phrase';
import { defaultState } from '../src/core/state';
import { studyChoices } from '../src/core/study';

const neck = { frets: 22, lowest: 0, fourths: false };
const A_MINOR = { root: 9, scaleId: 'minor-pentatonic' } as const;
// A minor pentatonic, form 1 at the 5th fret.
const FORM_1 = studyChoices({ ...defaultState(), frets: 22, root: 9, scaleId: 'minor-pentatonic', studyMode: 'position' }).find(s => s.form === 1 && s.anchor === 5)!;
const phrase = (melody: string): Phrase => ({ id: 't', title: 'T', why: '', family: 'minor', tempo: 80, meter: [4, 4], chords: 'i:4', melody });
const place = (melody: string) => placePhrase(phrase(melody), A_MINOR, FORM_1, neck)!;
const techs = (melody: string) => place(melody).notes.map(n => n.tech);

test('a hammer-on and a pull-off join two notes on one string', () => {
  const path = place('1:.5 h♭3:.5 p1:.5');
  assert.deepEqual(path.notes.map(n => n.id), ['6:5', '6:8', '6:5'], 'A and C on the low E string');
  assert.deepEqual(path.notes.map(n => n.tech), [undefined, { kind: 'hammer' }, { kind: 'pull' }]);
});

test('a hammer-on moves the phrase to where its two notes share a string', () => {
  // E and G lie on different strings at the lower octave of form 1; an octave up both are on the B string.
  assert.deepEqual(place('5:.5 h♭7:.5').notes.map(n => n.id), ['2:5', '2:8']);
});

test('a slide joins two notes on one string, and a slide with no note before it comes in from two frets away', () => {
  assert.deepEqual(place('4:.5 /5:.5').notes.map(n => [n.id, n.tech]), [['5:5', undefined], ['5:7', { kind: 'slide' }]]);
  assert.deepEqual(techs('/1:1'), [{ kind: 'slide-in', from: -2 }]);
  assert.deepEqual(techs('r:1 \\5:1'), [{ kind: 'slide-in', from: 2 }]);
});

test('a bend is fretted on the note below and heard at its target, on the top four strings', () => {
  const [bent] = place('4b5:1').notes;
  // The D on the A string cannot bend; the D on the G string can.
  assert.equal(bent.id, '3:7');
  assert.equal(bent.midi, 62, 'the fretted D');
  assert.deepEqual(bent.tech, { kind: 'bend', semitones: 2, release: false });
  assert.equal(heardMidi(bent), 64, 'heard as the E');
  assert.deepEqual(techs('4b5r:1'), [{ kind: 'bend', semitones: 2, release: true }]);
  assert.deepEqual(techs('♭7b1\':1').map(t => t?.kind === 'bend' && t.semitones), [2]);
});

test('marks that a hand cannot play are refused when the phrase is read', () => {
  for (const melody of ['h5:1', 'r:1 p5:1', '1:1 h♭7,:1', '5:1 p♭7:1', '1:1 h1\':1', '4:1 /4:1', '4b6:1', '4b4:1', '1:1 h4b5:1', '4b5:1 p4:1'])
    assert.throws(() => place(melody), SyntaxError, melody);
  assert.doesNotThrow(() => place('4b5r:1 p♭3:1'), 'a released bend can pull off');
});

test('articulate: linked notes ring on from one pluck, a slide glides into its note on the beat, a bend rises and falls', () => {
  assert.deepEqual(articulate(place('1:.5 h♭3:.5 p1:.5 ♭3:1').notes), [
    { note: 0, at: 0, midi: 45, moves: [{ at: .5, midi: 48, glide: 0 }, { at: 1, midi: 45, glide: 0 }] },
    { note: 3, at: 1.5, midi: 48, moves: [] },
  ]);
  assert.deepEqual(articulate(place('4:.5 /5:.5').notes), [{ note: 0, at: 0, midi: 50, moves: [{ at: .25, midi: 52, glide: .25 }] }]);
  assert.deepEqual(articulate(place('/1:1').notes), [{ note: 0, at: 0, midi: 43, moves: [{ at: 0, midi: 45, glide: .25 }] }]);
  assert.deepEqual(articulate(place('4b5:1').notes), [{ note: 0, at: 0, midi: 62, moves: [{ at: 0, midi: 64, glide: 1 / 3 }] }]);
  assert.deepEqual(articulate(place('4b5r:1').notes), [{ note: 0, at: 0, midi: 62, moves: [{ at: 0, midi: 64, glide: 1 / 3 }, { at: 1 - 1 / 3, midi: 62, glide: 1 / 3 }] }]);
  // A slice that starts on a linked note picks it: there is no note before it to ring on from.
  assert.deepEqual(articulate(place('1:.5 h♭3:.5').notes.slice(1)), [{ note: 0, at: .5, midi: 48, moves: [] }]);
});

test('the legato run picks the first note on each string and hammers the next, then pulls off on the way down', () => {
  const run = runPath('legato', A_MINOR, 'minor', FORM_1, neck)!;
  assert.deepEqual(run.notes.slice(0, 4).map(n => n.tech?.kind), [undefined, 'hammer', undefined, 'hammer']);
  assert.ok(run.notes.some(n => n.tech?.kind === 'pull'), 'pulls off coming down');
  assert.ok(run.notes.every((n, k) => !n.tech || run.notes[k - 1].string === n.string), 'every linked note is on the string of the note before');
  assert.equal(run.notes.at(-1)!.midi, 45, 'home on the root');
});
