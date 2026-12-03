import test from 'node:test';
import assert from 'node:assert/strict';
import { chordPlace, FIFTHS, fifthsCircle, keyPlace, spokeOf } from '../src/core/fifths';
import { parseChord } from '../src/core/harmony';
import { pathForSong } from '../src/core/song';
import { songById, SONGS } from '../src/core/songs';
import { defaultState } from '../src/core/state';

const chord = (symbol: string) => { const c = parseChord(symbol); assert.ok(c, `${symbol} parses`); return c; };
const neck = () => { const { frets, lowest, fourths } = defaultState(); return { frets, lowest, fourths }; };
const names = (cells: { name: string }[]) => cells.map(c => c.name).join(' ');

test('the twelve keys run clockwise by fifths, each with its relative minor inside', () => {
  assert.deepEqual(FIFTHS, [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]);
  const circle = fifthsCircle({ root: 0, scaleId: 'major' }, [], 'sharps');
  // Sharp keys on the right, flat keys on the left, as a key signature spells them; the bottom key takes the chosen spelling.
  assert.equal(names(circle.cells.filter(c => c.ring === 'major')), 'C G D A E B F♯ D♭ A♭ E♭ B♭ F');
  assert.equal(names(circle.cells.filter(c => c.ring === 'minor')), 'Am Em Bm F♯m C♯m G♯m D♯m B♭m Fm Cm Gm Dm');
  assert.equal(circle.cells.find(c => c.ring === 'major' && c.spoke === 6)?.also, 'G♭');
  assert.equal(circle.cells.find(c => c.ring === 'minor' && c.spoke === 6)?.also, 'E♭m');
  const flats = fifthsCircle({ root: 0, scaleId: 'major' }, [], 'flats');
  assert.equal(flats.cells.find(c => c.ring === 'major' && c.spoke === 6)?.name, 'G♭');
  assert.equal(flats.cells.find(c => c.ring === 'major' && c.spoke === 6)?.also, 'F♯');
  assert.equal(flats.cells.find(c => c.ring === 'major' && c.spoke === 1)?.also, undefined);
});

test('a pitch sits on the spoke a fifth-count from C', () => {
  assert.equal(spokeOf(0), 0);
  assert.equal(spokeOf(7), 1);
  assert.equal(spokeOf(5), 11);
  assert.equal(spokeOf(10), 10);
  assert.equal(spokeOf(-1), 5);
});

test('a chord lies on its root: major-third chords outside, minor-third chords inside', () => {
  assert.deepEqual(chordPlace(chord('G')), { spoke: 1, ring: 'major', exact: true });
  assert.deepEqual(chordPlace(chord('A7')), { spoke: 3, ring: 'major', exact: true });
  assert.deepEqual(chordPlace(chord('Bb7')), { spoke: 10, ring: 'major', exact: true });
  // Dm is the relative of F, so it sits inside F's spoke.
  assert.deepEqual(chordPlace(chord('Dm')), { spoke: 11, ring: 'minor', exact: true });
  assert.deepEqual(chordPlace(chord('Em7')), { spoke: 1, ring: 'minor', exact: true });
  // A diminished chord shares the minor third, so it takes the inner cell of its root, as a chord wheel draws vii°;
  // it is not that minor triad, so it is not exact. Chords with no third, or a raised fifth, stand on the root's key.
  assert.deepEqual(chordPlace(chord('Bdim')), { spoke: 2, ring: 'minor', exact: false });
  assert.deepEqual(chordPlace(chord('Bm7b5')), { spoke: 2, ring: 'minor', exact: false });
  assert.deepEqual(chordPlace(chord('Caug')), { spoke: 0, ring: 'major', exact: false });
  assert.deepEqual(chordPlace(chord('Dsus4')), { spoke: 2, ring: 'major', exact: false });
  assert.deepEqual(chordPlace(chord('E5')), { spoke: 4, ring: 'major', exact: false });
});

test('the key is marked on its tonic, and its neighbourhood is its signature and the keys a fifth either side', () => {
  assert.deepEqual(keyPlace({ root: 2, scaleId: 'minor' }), { spoke: 11, ring: 'minor' });
  assert.deepEqual(keyPlace({ root: 9, scaleId: 'major' }), { spoke: 3, ring: 'major' });
  assert.deepEqual(keyPlace({ root: 7, scaleId: 'mixolydian' }), { spoke: 1, ring: 'major' });
  assert.deepEqual(keyPlace({ root: 9, scaleId: 'minor-pentatonic' }), { spoke: 0, ring: 'minor' });

  const neighbours = (key: Parameters<typeof keyPlace>[0]) => names(fifthsCircle(key, [], 'sharps').cells.filter(c => c.diatonic));
  // D minor: the F signature, with B♭ and C beside it, and their relatives.
  assert.equal(neighbours({ root: 2, scaleId: 'minor' }), 'C B♭ F Am Gm Dm');
  // A mode reads its parent's signature: D dorian and G mixolydian use C's chords, so the neighbourhood is C's.
  assert.equal(neighbours({ root: 2, scaleId: 'dorian' }), 'C G F Am Em Dm');
  assert.equal(neighbours({ root: 7, scaleId: 'mixolydian' }), 'C G F Am Em Dm');
  // A scale that is not a mode of the major scale reads the signature of its third: major on the tonic, minor on its relative.
  assert.equal(neighbours({ root: 9, scaleId: 'minor-pentatonic' }), 'C G F Am Em Dm');
  assert.equal(neighbours({ root: 9, scaleId: 'harmonic-minor' }), 'C G F Am Em Dm');
  assert.equal(neighbours({ root: 7, scaleId: 'major-pentatonic' }), 'C G D Am Em Bm');

  const dorian = fifthsCircle({ root: 2, scaleId: 'dorian' }, [], 'sharps');
  assert.deepEqual(dorian.key, { spoke: 11, ring: 'minor' });
  assert.deepEqual(dorian.cells.filter(c => c.key).map(c => c.name), ['Dm']);
});

test("a song's chords light the cells they stand on, and a chord off the triads marks its cell as altered", () => {
  const circle = fifthsCircle({ root: 0, scaleId: 'major' }, ['C', 'G7', 'Am', 'Bdim', 'G'].map(chord), 'sharps');
  const used = circle.cells.filter(c => c.chords.length);
  assert.deepEqual(used.map(c => [c.name, c.chords.join(' '), c.exact]), [['C', 'C', true], ['G', 'G7 G', true], ['Am', 'Am', true], ['Bm', 'Bdim', false]]);
});

test('every song in the catalog places all its chords and its key on the circle', () => {
  for (const song of SONGS) {
    const path = pathForSong(song, neck()), id = song.id;
    const circle = fifthsCircle(path, path.chords.map(c => c.chord), 'sharps');
    const placed = circle.cells.flatMap(c => c.chords);
    assert.deepEqual([...placed].sort(), [...new Set(path.chords.map(c => c.chord.symbol))].sort(), id);
    assert.equal(circle.cells.filter(c => c.key).length, 1, id);
  }
  const rising = pathForSong(songById('house-of-the-rising-sun')!, neck());
  assert.equal(fifthsCircle(rising, [], 'sharps').cells.find(c => c.key)?.name, 'Dm');
});

test('the tonic is spelled as its cell on the circle spells it', () => {
  assert.equal(fifthsCircle({ root: 2, scaleId: 'dorian' }, [], 'sharps').tonic, 'D');
  assert.equal(fifthsCircle({ root: 10, scaleId: 'major' }, [], 'sharps').tonic, 'B♭');
  assert.equal(fifthsCircle({ root: 3, scaleId: 'minor' }, [], 'flats').tonic, 'E♭');
  assert.equal(fifthsCircle({ root: 3, scaleId: 'minor' }, [], 'sharps').tonic, 'D♯');
});

test('the circle names the spoke of the key signature its neighbourhood is centred on', () => {
  assert.equal(fifthsCircle({ root: 2, scaleId: 'minor' }, [], 'sharps').signature, 11);
  assert.equal(fifthsCircle({ root: 2, scaleId: 'dorian' }, [], 'sharps').signature, 0);
  assert.equal(fifthsCircle({ root: 9, scaleId: 'major' }, [], 'sharps').signature, 3);
});
