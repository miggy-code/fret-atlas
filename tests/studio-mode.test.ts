import test from 'node:test';
import assert from 'node:assert/strict';
import { clearMiss, startRecall } from '../src/core/song-recall';
import { chosen, recalled, takeoverOf } from '../src/components/useStudioMode';
import type { StudioMode } from '../src/components/useStudioMode';

const recall = startRecall(0, 4);
const drilling: StudioMode = { tab: 'practice', drill: {} };
const recalling: StudioMode = { tab: 'songs', recall };

test('a drill and a recall each take over the deck; a plain tab does not', () => {
  assert.equal(takeoverOf(drilling), 'drill');
  assert.equal(takeoverOf({ tab: 'practice', drill: { request: { pitches: [0, 4, 7], label: 'C major' } } }), 'drill');
  assert.equal(takeoverOf(recalling), 'recall');
  for (const tab of ['explore', 'practice', 'songs', 'phrases'] as const) assert.equal(takeoverOf({ tab }), undefined);
});

test('choosing a tab leaves a drill or a recall for the plain tab', () => {
  assert.deepEqual(chosen(drilling, 'songs'), { tab: 'songs' });
  assert.deepEqual(chosen(drilling, 'practice'), { tab: 'practice' });
  assert.deepEqual(chosen(recalling, 'explore'), { tab: 'explore' });
  assert.deepEqual(chosen({ tab: 'explore' }, 'phrases'), { tab: 'phrases' });
});

test('choosing Songs again keeps a running recall, as it always has', () => {
  assert.equal(chosen(recalling, 'songs'), recalling);
});

test('a change to a running recall replaces it, and ending it leaves the Songs tab', () => {
  const hinted = recalled(recalling, current => ({ ...current, at: 2 }));
  assert.deepEqual(hinted, { tab: 'songs', recall: { ...recall, at: 2 } });
  assert.deepEqual(recalled(recalling, () => null), { tab: 'songs' });
});

test('a change that arrives after the recall has ended does nothing', () => {
  // A slip's timer clears the miss after a moment; by then the player may have left the recall or the tab.
  const left: StudioMode[] = [{ tab: 'songs' }, { tab: 'explore' }, drilling];
  for (const mode of left) assert.equal(recalled(mode, clearMiss), mode);
});
