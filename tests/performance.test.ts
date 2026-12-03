import test from 'node:test';
import assert from 'node:assert/strict';
import { sustain } from '../src/components/audio';
import { placePhrase } from '../src/core/phrase';
import { PHRASES } from '../src/core/phrases';
import { performance } from '../src/core/performance';
import { pathForSong } from '../src/core/song';
import { SONGS } from '../src/core/songs';
import { defaultState } from '../src/core/state';
import { studyChoices } from '../src/core/study';

const neck = { frets: 12, lowest: 0, fourths: false };

test('chord changes are on the timeline whether or not the chords are strummed', () => {
  const path = pathForSong(SONGS[0], neck);
  // Note 18 starts over F and rings on into the A7 at beat 22: the board must move to A7 on that beat.
  const held = path.notes[17];
  assert.ok(held.start < 22 && held.start + held.beats > 22);
  for (const backing of [true, false]) {
    const { strikes } = performance(path, 0, path.notes.length - 1, { speed: 1, backing, neck });
    const a7 = strikes.find(s => s.beat === 22);
    assert.ok(a7, `a chord change at beat 22 with backing ${backing ? 'on' : 'off'}`);
    assert.ok(Math.abs(a7.at - (22 - path.notes[0].start) * 60 / path.tempo) < 1e-9, 'at its time in seconds');
    assert.equal(a7.strum.length > 0, backing, 'strummed only with backing on');
  }
});

test('a pick rings for its whole linked run, at the speed played', () => {
  const bend = PHRASES.find(p => p.id === 'minor-bend-and-hold')!;
  const form1 = studyChoices({ ...defaultState(), frets: 22, root: 9, scaleId: 'minor-pentatonic', studyMode: 'position' }).find(s => s.form === 1 && s.anchor === 5)!;
  const path = placePhrase(bend, { root: 9, scaleId: 'minor-pentatonic' }, form1, { ...neck, frets: 22 })!;
  const { cues } = performance(path, 0, path.notes.length - 1, { speed: .5, backing: false, neck });
  const beat = 60 / (bend.tempo * .5);
  // The opening bend is held two beats: 3.16 s at half speed.
  assert.equal(cues[0].hold, 2 * beat);
  // The release is picked again, and the pull-off rings on from it: one pick held for both notes.
  assert.equal(cues[1].hold, (path.notes[1].beats + path.notes[2].beats) * beat);
  assert.equal(cues[2].silent, true);
});

test('a plucked string sounds for as long as it is held, bends included', () => {
  // A short note keeps the plain pluck.
  assert.deepEqual(sustain(62, .5), { seconds: 1.8, loss: .497 });
  // A held bend outlasts it and is still clearly heard at its end.
  const held = sustain(62, 3.16, [{ at: 0, midi: 64, glide: .5 }]);
  const frequency = 440 * 2 ** ((62 - 69) / 12);
  assert.ok(held.seconds >= 3.16 + .3);
  assert.ok((2 * held.loss) ** (frequency * 2 ** (2 / 12) * 3.16) > .04, 'audible at the end of the hold');
  assert.ok(held.loss < .5, 'the string still decays');
});
