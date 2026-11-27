import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const phrases = (page: Page) => page.getByRole('region', { name: 'Phrases' });
const savedView = (page: Page) => page.evaluate(() => localStorage.getItem('fret-atlas-v4'));
async function listenIn(page: Page) {
  await page.route(/\/src\/components\/audio\.ts/, async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/export function pluck\(([^)]*)\)\s*\{/, match => `${match} (window.__plucks ??= []).push({ midi: arguments[0], level: arguments[2] ?? 1 });`);
    expect(body).toContain('__plucks');
    await route.fulfill({ response, body });
  });
}
const heard = (page: Page) => page.evaluate(() => { const plucks = (window as any).__plucks ?? []; (window as any).__plucks = []; return plucks as { midi: number; level: number }[]; });
const OPEN = [64, 59, 55, 50, 45, 40];
const midiOf = (id: string) => { const [string, fret] = id.split(':').map(Number); return OPEN[string - 1] + fret; };
const lit = (page: Page) => page.locator('.note-node.is-playing').getAttribute('data-note-id').then(id => id!);
const held = (page: Page) => page.locator('.note-node:has(.song-chord-shade)').evaluateAll(nodes => nodes.map(n => n.getAttribute('data-note-id')!));

async function open(page: Page) {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Scale' }).waitFor();
  await expect.poll(() => savedView(page)).not.toBeNull();
}

test('a phrase plays in the form on the board, and every note heard is drawn: the melody note and the grip under it', async ({ page }) => {
  await listenIn(page);
  await open(page);
  const before = await savedView(page);
  const panel = phrases(page);
  await expect(panel.getByRole('button', { name: 'Listen' })).toHaveCount(0);
  await panel.getByRole('combobox', { name: 'Phrase' }).selectOption('minor-climb-home');
  await expect(panel).toContainText('a line that ends where the chord lives');
  // A minor pentatonic, form 1 at the 5th fret: the phrase starts on the A on the low E string.
  await expect.poll(() => lit(page)).toBe('6:5');
  await expect(page.locator('.fretboard')).toHaveClass(/is-singing/);
  await expect(panel.locator('.phrase-now')).toContainText('Note 1 of 12');
  await expect(panel.locator('.phrase-now')).toContainText('Am');

  for (let k = 1; k < 6; k++) {
    await heard(page);
    await panel.getByRole('button', { name: 'Next note' }).click();
    await expect(panel.locator('.phrase-now')).toContainText(`Note ${k + 1} of 12`);
    const now = await lit(page);
    const plucks = await heard(page);
    expect(plucks.filter(p => p.level > .5).map(p => p.midi), `note ${k + 1}`).toEqual([midiOf(now)]);
    const shaded = (await held(page)).map(midiOf).sort((a, b) => a - b);
    expect(shaded.length, 'a grip is shaded').toBeGreaterThan(2);
    expect(plucks.filter(p => p.level <= .5).map(p => p.midi).sort((a, b) => a - b), `chord under note ${k + 1}`).toEqual(shaded);
  }
  // Listening strums the grip drawn, and each strum flashes it.
  const strikes = () => page.locator('.song-grip').getAttribute('data-strikes').then(Number);
  const struck = await strikes();
  await panel.getByRole('button', { name: 'Listen' }).click();
  await expect.poll(strikes).toBeGreaterThan(struck);
  await panel.getByRole('button', { name: 'Stop' }).click();
  // Choosing and playing a phrase never changes the saved view.
  expect(await savedView(page)).toBe(before);

  await panel.getByRole('combobox', { name: 'Phrase' }).selectOption('');
  await expect(page.locator('.fretboard')).not.toHaveClass(/is-singing/);
  await expect(page.locator('.song-grip')).toHaveCount(0);
});

test('the phrases sit right under the board, and from the whole neck one click shows a form to play them in', async ({ page }) => {
  await open(page);
  const panel = phrases(page);
  // The first thing below the board's note bar, ahead of the scale tones and chord.
  const order = await page.evaluate(() => {
    const panel = document.querySelector('[aria-label="Phrases"]')!, tones = document.querySelector('[aria-label="Explore"]')!;
    return panel.compareDocumentPosition(tones) & Node.DOCUMENT_POSITION_FOLLOWING;
  });
  expect(order, 'the phrases come before the scale tones').toBeTruthy();
  await page.getByRole('button', { name: 'Whole neck', exact: true }).click();
  await expect(panel.getByRole('combobox', { name: 'Phrase' })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Show one form' }).click();
  await expect(page.getByRole('button', { name: 'Position', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await panel.getByRole('combobox', { name: 'Phrase' }).selectOption('minor-climb-home');
  await expect.poll(() => lit(page)).toBe('6:5');
});

test('the phrase follows the atlas: another form moves it there, a run climbs from the root, and a scale with no family has none', async ({ page }) => {
  await open(page);
  const panel = phrases(page);
  await panel.getByRole('combobox', { name: 'Phrase' }).selectOption('minor-climb-home');
  await expect.poll(() => lit(page)).toBe('6:5');
  await page.getByRole('button', { name: 'Form 2', exact: true }).click();
  await expect.poll(() => lit(page)).not.toBe('6:5');
  expect(midiOf(await lit(page)) % 12, 'still starting on an A').toBe(9);
  const inForm = await page.locator('.note-node.is-song-note').evaluateAll(nodes => nodes.map(n => Number(n.getAttribute('data-note-id')!.split(':')[1])));
  expect(Math.min(...inForm), 'form 2 sits from the 7th fret').toBeGreaterThanOrEqual(7);

  await panel.getByRole('combobox', { name: 'Phrase' }).selectOption('run-threes');
  await expect(panel).toContainText('Three notes up');
  expect(midiOf(await lit(page)) % 12, 'a run starts on the root').toBe(9);

  await page.getByRole('combobox', { name: 'Scale' }).selectOption('whole-tone');
  await expect(panel).toContainText('minor and major families');
  await expect(panel.getByRole('combobox', { name: 'Phrase' })).toHaveCount(0);
  await expect(page.locator('.fretboard')).not.toHaveClass(/is-singing/);
});
