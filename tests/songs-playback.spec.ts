import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// Each pluck is recorded with when it is due to sound and whether it was silenced before then.
type Heard = { midi: number; due: number; cancelled: boolean };
async function listenIn(page: Page) {
  await page.route(/\/src\/components\/audio\.ts/, async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/export function pluck\(/, `export function pluck(...args) {
      const heard = { midi: args[0], due: performance.now() + (args[1] ?? 0) * 1000, cancelled: false };
      (window.__plucks ??= []).push(heard);
      const cancel = sounded(...args);
      return () => { heard.cancelled = true; cancel(); };
    }
    function sounded(`);
    expect(body).toContain('__plucks');
    await route.fulfill({ response, body });
  });
}
const heard = (page: Page) => page.evaluate(() => ((window as any).__plucks ?? []) as Heard[]);
const now = (page: Page) => page.evaluate(() => performance.now());
const player = (page: Page) => page.getByRole('region', { name: 'Song player' });
const study = (page: Page) => page.getByRole('region', { name: 'Song study' });

async function openSongs(page: Page) {
  await listenIn(page);
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Scale' }).waitFor();
  await page.getByRole('tab', { name: 'Songs' }).click();
}
async function settings(page: Page, toggle: string) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('checkbox', { name: toggle }).click();
  await page.getByRole('button', { name: 'Close settings' }).click();
}

test('changing the tuning while a song plays stops the old route', async ({ page }) => {
  await openSongs(page);
  const bar = player(page);
  await bar.getByRole('button', { name: 'Listen' }).click();
  await expect(bar.getByRole('button', { name: 'Stop' })).toBeVisible();
  await settings(page, 'All fourths');
  const changed = await now(page);
  // Nothing of the old fingering is still to come, and the player is ready to play the new one.
  expect((await heard(page)).filter(p => p.due > changed + 50 && !p.cancelled)).toEqual([]);
  await expect(bar.getByRole('button', { name: 'Listen' })).toBeVisible();
  await expect(bar.locator('.song-now')).toContainText('Note 1 of 37');
});

test('muting a running loop silences what is queued, and the loop comes round without sound', async ({ page }) => {
  await openSongs(page);
  const bar = player(page);
  // Wayfaring Stranger's first line is nine notes and under four seconds long.
  await bar.getByRole('combobox', { name: 'Song' }).selectOption('wayfaring-stranger');
  await study(page).getByRole('checkbox', { name: 'Loop the phrase' }).check();
  await bar.getByRole('button', { name: 'Loop phrase' }).click();
  await expect(bar.locator('.song-now')).toContainText('Note 3 of 51', { timeout: 10000 });
  await settings(page, 'Sound');
  const muted = await now(page);
  expect((await heard(page)).filter(p => p.due > muted + 50 && !p.cancelled)).toEqual([]);
  const before = (await heard(page)).length;
  // Round again, on the board only.
  await expect(bar.locator('.song-now')).toContainText('Note 9 of 51', { timeout: 15000 });
  await expect(bar.locator('.song-now')).toContainText(/Note [1-8] of 51/, { timeout: 15000 });
  expect((await heard(page)).length).toBe(before);
  await bar.getByRole('button', { name: 'Stop' }).click();
});

test('with the chords not strummed, the board still moves to a chord that changes under a held note', async ({ page }) => {
  await openSongs(page);
  const bar = player(page);
  await study(page).getByRole('checkbox', { name: 'Chords under the melody' }).uncheck();
  for (let i = 0; i < 17; i++) await bar.getByRole('button', { name: 'Next note' }).click();
  const readout = bar.locator('.song-now');
  await expect(readout).toContainText('Note 18 of 37');
  await expect(readout.locator('[data-fact="chord"]')).toContainText('F');
  await bar.getByRole('button', { name: 'Listen' }).click();
  // Note 18 is held from beat 19 to 23; the A7 comes in on beat 22, while it still rings.
  await expect.poll(() => readout.textContent(), { intervals: [50], timeout: 5000 }).toMatch(/Note 18 of 37[\s\S]*Over A7/);
  await bar.getByRole('button', { name: 'Stop' }).click();
});

test('Explore leaves the chord book unloaded until a melody tab needs it', async ({ page }) => {
  const books: string[] = [];
  page.on('request', request => { if (request.url().includes('chords-db')) books.push(request.url()); });
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Scale' }).waitFor();
  await page.waitForLoadState('networkidle');
  expect(books).toEqual([]);
  await page.getByRole('tab', { name: 'Songs' }).click();
  await expect(player(page).locator('.song-now')).toContainText('Note 1 of 37');
  expect(books.length).toBeGreaterThan(0);
});
