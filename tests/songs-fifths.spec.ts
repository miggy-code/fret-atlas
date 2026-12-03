import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { loadChordBook } from '../src/core/chord-shapes';
import { chordPlace, fifthsCircle } from '../src/core/fifths';
import { pathForSong } from '../src/core/song';
import { songById } from '../src/core/songs';
import { defaultState } from '../src/core/state';

const { frets, lowest, fourths } = defaultState();
// The route built here to check the page needs the chord book, as the page does.
await loadChordBook();
const rising = pathForSong(songById('house-of-the-rising-sun')!, { frets, lowest, fourths });
// The cell each note's chord lights, named as the circle names it.
const cells = fifthsCircle(rising, [], 'sharps').cells;
const litAt = (index: number) => {
  const chord = rising.notes[index].chord;
  if (chord === null) return null;
  const place = chordPlace(rising.chords[chord].chord);
  return cells.find(c => c.spoke === place.spoke && c.ring === place.ring)!.name;
};

async function openSongs(page: Page) {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Scale' }).waitFor();
  await page.getByRole('tab', { name: 'Songs' }).click();
}
const disclosure = (page: Page) => page.getByRole('region', { name: 'Song study' }).locator('details.fifths');
const circle = (page: Page) => page.getByRole('figure', { name: /Circle of fifths/ });

test('the circle of fifths marks the key, lights the chord sounding as the song steps, and can be hidden', async ({ page }) => {
  await openSongs(page);
  const bar = page.getByRole('region', { name: 'Song player' });
  // Shown by default, with the song's key marked on its tonic and every chord the song uses lit.
  await expect(circle(page)).toBeVisible();
  await expect(circle(page).locator('.fifths-cell.is-key')).toHaveAttribute('data-name', 'Dm');
  await expect(disclosure(page).locator('summary')).toContainText('D minor');
  const used = [...new Set(rising.chords.map(c => { const p = chordPlace(c.chord); return cells.find(x => x.spoke === p.spoke && x.ring === p.ring)!.name; }))];
  await expect(circle(page).locator('.fifths-cell.is-used')).toHaveCount(used.length);

  // Stepping through the song, the cell of the chord under the note is the one lit, and the centre names that chord.
  const changes = rising.notes.filter((n, i) => i > 0 && n.chord !== rising.notes[i - 1].chord).slice(0, 3).map(n => n.index);
  expect(changes.length).toBeGreaterThan(1);
  let at = 0;
  const now = circle(page).locator('.fifths-cell.is-now');
  for (const target of [0, ...changes]) {
    while (at < target) { await bar.getByRole('button', { name: 'Next note' }).click(); at++; }
    await expect(bar.locator('.song-now')).toContainText(`Note ${at + 1} of`);
    const lit = litAt(at);
    if (lit === null) { await expect(now).toHaveCount(0); continue; }
    await expect(now).toHaveAttribute('data-name', lit);
    await expect(circle(page).locator('.fifths-now')).toContainText(rising.chords[rising.notes[at].chord!].chord.symbol);
  }

  // Hiding it is remembered on this device.
  await disclosure(page).locator('summary').click();
  await expect(circle(page)).toBeHidden();
  await openSongs(page);
  await expect(disclosure(page)).not.toHaveAttribute('open');
  await expect(circle(page)).toBeHidden();
  await disclosure(page).locator('summary').click();
  await expect(circle(page)).toBeVisible();
});

test('the circle fits a phone without widening the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSongs(page);
  await circle(page).scrollIntoViewIfNeeded();
  await expect(circle(page)).toBeVisible();
  const box = await circle(page).boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
