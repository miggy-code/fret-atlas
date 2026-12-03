// The hand-written phrases, original to this app. Each teaches one habit of a pleasant line and says which in `why`.
//
// The rules every phrase keeps (checked in tests/phrase-catalog.test.ts, in all twelve keys and every form above the nut):
// - it fits inside every form of its family, and every chord under it has a grip inside the form: what is heard is drawn;
// - the note sounding as each chord arrives is a tone of that chord;
// - the last note is the root or third of the last chord;
// - every note is in the key (natural minor or major), and a note outside the pentatonic either passes on a weak beat
//   (an off-beat, or beat 2 or 4) or is a tone of the chord sounding;
// - the one note allowed from outside the key is the blue note (♭5 in minor, ♭3 in major), passing on a weak beat.
// A power chord (`i5`) has no third, so a phrase over one ends on its root.
// A hammer, pull or slide keeps two notes on one string, and a bend is fretted on the top four strings, so a phrase that
// uses them names the `forms` it lies in (the catalog test holds it to every one, in every key). A bend is heard at its
// target, and the rules above hear it there.
// Degrees and numerals are written as `src/core/phrase.ts` describes. Keep a phrase within about an octave and a half,
// or it will not fit the forms.
import type { Phrase } from './phrase';

export const PHRASES: readonly Phrase[] = [
  {
    id: 'minor-climb-home', title: 'Climb, then come home', family: 'minor', tempo: 84, meter: [4, 4],
    why: 'Up the pentatonic and back down to the root: a line that ends where the chord lives sounds finished.',
    chords: 'i:8',
    melody: "1:.5 ♭3:.5 4:.5 5:.5 ♭7:.5 5:.5 4:1 ♭3:.5 4:.5 ♭3:.5 1:.5 1:2",
  },
  {
    id: 'minor-call-answer', title: 'Call and answer', family: 'minor', tempo: 84, meter: [4, 4],
    why: 'Bar two repeats bar one’s rhythm a step lower, over the iv chord: repeat an idea, then change it a little.',
    chords: 'i:4 iv:4',
    melody: "5:.5 ♭7:.5 1':1 ♭7:.5 5:1.5 4:.5 5:.5 ♭6:1 5:.5 4:1.5",
  },
  {
    id: 'minor-step-down', title: 'Step down the chords', family: 'minor', tempo: 80, meter: [4, 4],
    why: 'The top note falls a step as each chord arrives (♭3, 2, 1, 2, ♭3): every change lands on a tone of the new chord.',
    chords: 'i:2 ♭VII:2 ♭VI:2 ♭VII:2 i:4',
    melody: "♭3':1 4':.5 ♭3':.5 2':1 1':.5 2':.5 1':1 ♭7:.5 1':.5 2':1 4':1 ♭3':4",
  },
  {
    id: 'minor-lean-on-the-sixth', title: 'Lean on the ♭VI', family: 'minor', tempo: 80, meter: [4, 4],
    why: 'Over ♭VI the root of the key is a chord tone; step down through ♭6, and land on ♭3 as i returns.',
    chords: '♭VI:4 ♭VII:2 i:2',
    melody: "1':1 ♭7:.5 ♭6:.5 5:1 ♭3:1 4:1 5:1 ♭3:2",
  },
  {
    id: 'minor-triplet-loop', title: 'Triplet rock loop', family: 'minor', tempo: 92, meter: [4, 4],
    why: 'Three notes (1, ♭7, 5) looped in triplets turn a tiny shape into momentum; rock solos are built from loops like this.',
    chords: 'i5:4',
    melody: "1':1/3 ♭7:1/3 5:1/3 1':1/3 ♭7:1/3 5:1/3 ♭7:1/3 5:1/3 4:1/3 5:1/2 1:1/2",
  },
  {
    id: 'minor-power-riff', title: 'Lead over power chords', family: 'minor', tempo: 96, meter: [4, 4],
    why: 'Each power chord (i5, ♭VI5, ♭VII5) is met by one of its own two notes, so the lead locks to the riff underneath.',
    chords: 'i5:2 ♭VI5:2 ♭VII5:2 i5:2',
    melody: "1':1 ♭7:.5 5:.5 ♭3':1 1':.5 ♭7:.5 ♭7:1 5:.5 4:.5 5:1 1:1",
  },
  {
    id: 'minor-blues-descent', title: 'Blues fall through the ♭5', family: 'minor', tempo: 80, meter: [4, 4],
    why: 'Down the pentatonic from the top root with the blue ♭5 squeezed between 5 and 4: a passing note on the off-beat that makes it sound like the blues.',
    chords: 'i7:4',
    melody: "1':.5 ♭7:.5 5:.5 ♭5:.5 4:.5 ♭3:.5 1:1",
  },
  {
    id: 'minor-answer-from-the-iv', title: 'Ask on iv, answer on i', family: 'minor', tempo: 80, meter: [4, 4],
    why: 'A phrase that hangs on the root over iv7, answered over i7 by one that walks down home: the blues’ question and reply.',
    chords: 'iv7:4 i7:4',
    melody: "♭3':.5 1':.5 ♭7:.5 1':1.5 ♭7:.5 5:.5 5:.5 ♭7:.5 5:.5 4:.5 ♭3:1 1:1",
  },
  {
    id: 'minor-bend-to-root', title: 'Bend the ♭7 up to the root', family: 'minor', tempo: 80, meter: [4, 4], forms: [1, 3, 4, 5],
    why: 'The most played bend in rock: push the ♭7 a whole step up to the root, let it down, and pull off to the 5. The bend lands on a tone of the chord, so it sings.',
    chords: 'i:8',
    melody: "♭7b1':1 ♭7b1'r:1 p5:.5 ♭3:.5 4:.5 ♭3:.5 1:4",
  },
  {
    id: 'minor-hammer-pull', title: 'Hammer and pull in the box', family: 'minor', tempo: 84, meter: [4, 4],
    why: 'Pick once and let the fretting hand do the rest: a hammer-on up the string and a pull-off back make the line flow like a voice.',
    chords: 'i:8',
    melody: '1:.5 h♭3:.5 p1:.5 ♭3:.5 4:.5 h5:.5 p4:.5 ♭3:.5 1:4',
  },
  {
    id: 'minor-slide-into-five', title: 'Slide into the 5', family: 'minor', tempo: 80, meter: [4, 4], forms: [1, 4, 5],
    why: 'Sliding in from two frets below is the blues’ way into a note: you hear it arrive. Later the 4 slides up into the 5 the same way.',
    chords: 'i7:8',
    melody: '/5:1 ♭7:.5 5:.5 4:.5 /5:.5 4:.5 ♭3:.5 1:4',
  },
  {
    id: 'minor-bend-and-hold', title: 'Bend, hold, release', family: 'minor', tempo: 76, meter: [4, 4], forms: [1, 2, 3, 4],
    why: 'Hold the 4 bent up to the 5 for two beats, bend it again and let it fall, then pull off to the ♭3: a held bend lets the note cry before the line goes home.',
    chords: 'i:8',
    melody: '4b5:2 4b5r:1 p♭3:.5 1:.5 ♭7,:.5 1:3.5',
  },
  {
    id: 'minor-push-the-third', title: 'Push the ♭3 up to the 4', family: 'minor', tempo: 92, meter: [4, 4], forms: [1, 2, 3, 5],
    why: 'Over a power chord the ♭3 bends up to the 4 and back down: it rubs against the riff, then pulls off home to the root.',
    chords: 'i5:8',
    melody: '1:1 ♭3b4:1 ♭3b4r:1 p1:.5 ♭7,:.5 1:4',
  },
  {
    id: 'major-land-on-the-third', title: 'Land on the third', family: 'major', tempo: 84, meter: [4, 4],
    why: 'Each chord is met by one of its own tones (3, 6, 7), and the line comes to rest on the 3 of I: the sweetest place to stop.',
    chords: 'I:2 IV:2 V:2 I:2',
    melody: '3:1 2:.5 1:.5 6,:1 1:1 7,:1 2:1 3:2',
  },
  {
    id: 'major-call-answer', title: 'Question and answer', family: 'major', tempo: 84, meter: [4, 4],
    why: 'A rising question over I, a falling answer over IV, and home on the 3: two short ideas that talk to each other.',
    chords: 'I:4 IV:2 I:2',
    melody: '1:.5 2:.5 3:.5 5:.5 6:1 5:1 6:.5 5:.5 4:1 3:2',
  },
  {
    id: 'major-sixth-sweetness', title: 'Reach for the 6', family: 'major', tempo: 88, meter: [4, 4],
    why: 'The 6 above the 5 gives the major pentatonic its open, country sound; the line turns at the top and walks home to 1.',
    chords: 'I:8',
    melody: "5:.5 6:.5 1':1 6:.5 5:.5 3:1 2:.5 3:.5 5:.5 3:.5 2:1 1:1",
  },
  {
    id: 'major-target-the-four', title: 'Aim at the IV', family: 'major', tempo: 84, meter: [4, 4],
    why: 'The line is heading somewhere: it arrives on the IV chord with its root’s neighbour and settles on the IV’s third, the 6.',
    chords: 'I:4 IV:4',
    melody: '3:.5 5:.5 6:.5 5:.5 3:.5 2:.5 1:1 1:.5 2:.5 3:.5 5:.5 6:2',
  },
  {
    id: 'major-blue-third', title: 'The blue third', family: 'major', tempo: 88, meter: [4, 4],
    why: 'The ♭3 slipped in on the off-beat and rolled up into the 3: the bluesy edge country and rock players put on the major pentatonic.',
    chords: 'I:8',
    melody: '1:.5 2:.5 ♭3:.5 3:.5 5:.5 6:.5 5:1 3:.5 2:.5 1:.5 6,:.5 1:2',
  },
  {
    id: 'major-rock-cadence', title: 'I, ♭VII, IV', family: 'major', tempo: 92, meter: [4, 4],
    why: 'The rock progression: ♭VII borrowed from the minor gives it swagger. The line steps down 3, 2, 6 so each chord gets a note of its own.',
    chords: 'I:2 ♭VII:2 IV:4',
    melody: '3:1 2:.5 1:.5 2:1 1:.5 6,:.5 6,:.5 1:.5 2:.5 1:.5 6,:2',
  },
  {
    id: 'major-power-boogie', title: 'Boogie over I5, IV5, V5', family: 'major', tempo: 100, meter: [4, 4],
    why: 'The boogie climbs 1, 3, 5, 6 and turns; meet each power chord with its root or fifth and the lead walks with the band.',
    chords: 'I5:2 IV5:2 V5:2 I5:2',
    melody: "1:.5 3:.5 5:.5 6:.5 1':.5 6:.5 5:.5 3:.5 2:.5 3:.5 5:.5 3:.5 1:2",
  },
  {
    id: 'major-hammer-to-the-third', title: 'Hammer on to the 3', family: 'major', tempo: 88, meter: [4, 4], forms: [1, 2, 4, 5],
    why: 'The 2 hammered up into the 3 is the sound of country guitar: the line reaches the sweetest note of the chord without picking it.',
    chords: 'I:8',
    melody: '1:.5 2:.5 h3:.5 5:.5 6:.5 5:.5 3:.5 p2:.5 1:4',
  },
  {
    id: 'major-bend-the-two', title: 'Bend the 2 up to the 3', family: 'major', tempo: 80, meter: [4, 4], forms: [1, 2, 3, 4],
    why: 'Bend the 2 a whole step up to the 3, the chord’s own third; later release it and pull off to the root. A bend that lands on a chord tone sounds like a pedal steel.',
    chords: 'I:4 IV:2 I:2',
    melody: '2b3:1 1:.5 6,:.5 1:1 2b3r:1 p1:.5 6,:.5 1:3',
  },
  {
    id: 'major-pick-and-hammer', title: 'Pick one, hammer one', family: 'major', tempo: 88, meter: [4, 4], forms: [1, 3, 5],
    why: 'Notes in pairs, picked then hammered going up and pulled off coming down: a picked note followed by a slurred one gives the line its lilt.',
    chords: 'I:8',
    melody: '1:.5 h2:.5 3:.5 h5:.5 6:.5 5:.5 p3:.5 2:.5 p1:.5 6,:.5 1:3',
  },
  {
    id: 'major-slide-to-the-third', title: 'Slide up to the 3', family: 'major', tempo: 84, meter: [4, 4], forms: [1, 2, 4, 5],
    why: 'Slide from the 2 up into the 3 and hold it: the slide makes arriving on the third an event, then the line walks home to 1.',
    chords: 'I:8',
    melody: '1:.5 2:.5 /3:1 5:.5 3:.5 2:.5 1:.5 6,:.5 1:3.5',
  },
];
