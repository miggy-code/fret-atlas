// Plucked-string sounds synthesized in the browser (Karplus–Strong), so the app ships no audio files.
import type { Glide } from '../core/performance';

export type { Glide } from '../core/performance';
let context: AudioContext | undefined;
let input: AudioNode | undefined;
const buffers = new Map<string, AudioBuffer>();

function audio() {
  if (typeof AudioContext === 'undefined') return undefined;
  if (!context) {
    context = new AudioContext();
    const tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 4200;
    const volume = context.createGain();
    volume.gain.value = .55;
    tone.connect(volume).connect(context.destination);
    input = tone;
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const PLUCK = 1.8, LOSS = .497, RELEASE = .4;
// How loud a held string still is when its hold ends, and the slowest the loop may lose energy to get there.
const AUDIBLE = .05;

/**
 * How long a pluck held `hold` seconds sounds, and how much its delay loop keeps each pass (.5 keeps everything). A short
 * note is the plain pluck; a held one (a long note, a bend held, a run of hammers and pulls) rings past its hold and loses
 * less each pass, so it is still heard when the hold ends, at the highest pitch its moves reach.
 */
export function sustain(midi: number, hold: number, moves: readonly Glide[] = []): { seconds: number; loss: number } {
  if (hold + RELEASE <= PLUCK) return { seconds: PLUCK, loss: LOSS };
  const top = frequency(Math.max(midi, ...moves.map(m => m.midi)));
  return { seconds: Math.ceil((hold + RELEASE) * 2) / 2, loss: Math.max(LOSS, .5 * AUDIBLE ** (1 / (top * hold))) };
}

// A noise burst through a delay line and averaging filter, long enough to play `seconds` at up to `ratio` times its
// pitch. Returns the buffer and its native pitch.
function stringBuffer(ctx: AudioContext, midi: number, seconds: number, loss: number, ratio: number) {
  const period = Math.max(2, Math.round(ctx.sampleRate / frequency(midi)));
  const length = Math.round(ctx.sampleRate * seconds * ratio);
  const key = `${period} ${length} ${loss}`;
  let buffer = buffers.get(key);
  if (!buffer) {
    buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < period; i++) data[i] = Math.random() * 2 - 1;
    data[period] = data[0];
    for (let i = period + 1; i < data.length; i++) data[i] = loss * (data[i - period] + data[i - period - 1]);
    buffers.set(key, buffer);
  }
  // The two-point average delays the loop by half a sample.
  return { buffer, rate: frequency(midi) / (ctx.sampleRate / (period + .5)) };
}

/**
 * Plucks one note, optionally `delay` seconds from now, held `hold` seconds. `moves` change the pitch while the string
 * rings, as a hammer-on, pull-off, slide or bend does, without a new pick. Returns a function that silences it.
 */
export function pluck(midi: number, delay = 0, level = 1, moves: readonly Glide[] = [], hold = 0): () => void {
  const ctx = audio();
  if (!ctx || !input) return () => {};
  const { seconds, loss } = sustain(midi, hold, moves);
  const ratio = 2 ** ((Math.max(midi, ...moves.map(m => m.midi)) - midi) / 12);
  const { buffer, rate } = stringBuffer(ctx, midi, seconds, loss, ratio * 1.01);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = ctx.createGain();
  const start = ctx.currentTime + delay;
  // Playing the string's buffer faster raises its pitch: a move is a change of playback rate.
  source.playbackRate.setValueAtTime(rate, start);
  let held = rate;
  for (const move of moves) {
    const to = rate * 2 ** ((move.midi - midi) / 12), at = start + Math.max(0, move.at);
    if (move.glide > 0) { source.playbackRate.setValueAtTime(held, at); source.playbackRate.linearRampToValueAtTime(to, at + move.glide); }
    else source.playbackRate.setValueAtTime(to, at);
    held = to;
  }
  gain.gain.setValueAtTime(level * .8, start);
  gain.gain.exponentialRampToValueAtTime(.001, start + seconds - .1);
  source.connect(gain).connect(input);
  source.start(start);
  source.stop(start + seconds);
  return () => { try { source.stop(); } catch { /* Already finished. */ } };
}

/** A short muted thud for a wrong answer. */
export function thud() {
  const ctx = audio();
  if (!ctx || !input) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(150, start);
  osc.frequency.exponentialRampToValueAtTime(70, start + .14);
  gain.gain.setValueAtTime(.35, start);
  gain.gain.exponentialRampToValueAtTime(.001, start + .16);
  osc.connect(gain).connect(input);
  osc.start(start);
  osc.stop(start + .18);
}
