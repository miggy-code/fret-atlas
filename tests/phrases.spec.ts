import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const phrases = (page: Page) => page.getByRole('region', { name: 'Phrases' });
// The chooser is two groups of buttons, runs and licks; pressing the chosen one again puts it away.
const pick = (page: Page, title: string) => phrases(page).getByRole('button', { name: title, exact: true });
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
  await page.getByRole('tab', { name: 'Phrases' }).click();
}

test('a phrase plays in the form on the board, and every note heard is drawn: the melody note and the grip under it', async ({ page }) => {
  await listenIn(page);
  await open(page);
  const before = await savedView(page);
  const panel = phrases(page);
  await expect(panel.getByRole('button', { name: 'Listen' })).toHaveCount(0);
  await pick(page, 'Climb, then come home').click();
  await expect(pick(page, 'Climb, then come home')).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.getByRole('heading', { name: 'Climb, then come home' })).toBeVisible();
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

  await pick(page, 'Climb, then come home').click();
  await expect(pick(page, 'Climb, then come home')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.fretboard')).not.toHaveClass(/is-singing/);
  await expect(page.locator('.song-grip')).toHaveCount(0);
});

test('phrases have their own tab, between Explore and Practice, and Explore no longer shows them', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Scale' }).waitFor();
  await expect(page.getByRole('tab')).toHaveText(['Explore', 'Phrases', 'Practice', 'Songs']);
  await expect(phrases(page)).toHaveCount(0);
  await page.getByRole('tab', { name: 'Phrases' }).click();
  await expect(page.getByRole('tab', { name: 'Phrases' })).toHaveAttribute('aria-selected', 'true');
  const panel = phrases(page);
  await expect(panel.getByRole('group', { name: 'Runs' }).getByRole('button')).toHaveCount(7);
  await expect(panel.getByRole('group', { name: 'Licks' }).getByRole('button', { name: 'Climb, then come home', exact: true })).toBeVisible();
  // The phrase follows the study controls, so they stay; the Explore deck does not.
  await expect(page.getByRole('combobox', { name: 'Key', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Form 2', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Explore' })).toHaveCount(0);
  // Nothing plays until a phrase is chosen, and the board is the plain form.
  await expect(panel.getByRole('button', { name: 'Listen' })).toHaveCount(0);
  await expect(page.locator('.fretboard')).not.toHaveClass(/is-singing/);

  await pick(page, 'Climb, then come home').click();
  await expect(page.locator('.fretboard')).toHaveClass(/is-singing/);
  // Leaving the tab puts the phrase away; coming back finds it where it was.
  await page.getByRole('tab', { name: 'Explore' }).click();
  await expect(page.locator('.fretboard')).not.toHaveClass(/is-singing/);
  await expect(phrases(page)).toHaveCount(0);
  await page.getByRole('tab', { name: 'Phrases' }).click();
  await expect(pick(page, 'Climb, then come home')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => lit(page)).toBe('6:5');
});

test('from the whole neck one click shows a form to play the phrases in', async ({ page }) => {
  await open(page);
  const panel = phrases(page);
  await page.getByRole('button', { name: 'Whole neck', exact: true }).click();
  await expect(panel.getByRole('group', { name: 'Licks' })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Show one form' }).click();
  await expect(page.getByRole('button', { name: 'Position', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await pick(page, 'Climb, then come home').click();
  await expect.poll(() => lit(page)).toBe('6:5');
});

test('the phrase follows the atlas: another form moves it there, a run climbs from the root, and a scale with no family has none', async ({ page }) => {
  await open(page);
  const panel = phrases(page);
  await pick(page, 'Climb, then come home').click();
  await expect.poll(() => lit(page)).toBe('6:5');
  await page.getByRole('button', { name: 'Form 2', exact: true }).click();
  await expect.poll(() => lit(page)).not.toBe('6:5');
  expect(midiOf(await lit(page)) % 12, 'still starting on an A').toBe(9);
  const inForm = await page.locator('.note-node.is-song-note').evaluateAll(nodes => nodes.map(n => Number(n.getAttribute('data-note-id')!.split(':')[1])));
  expect(Math.min(...inForm), 'form 2 sits from the 7th fret').toBeGreaterThanOrEqual(7);

  await pick(page, 'In threes').click();
  await expect(panel).toContainText('Three notes up');
  expect(midiOf(await lit(page)) % 12, 'a run starts on the root').toBe(9);

  await page.getByRole('combobox', { name: 'Scale' }).selectOption('whole-tone');
  await expect(panel).toContainText('minor and major families');
  await expect(panel.getByRole('group', { name: 'Runs' })).toHaveCount(0);
  await expect(page.locator('.fretboard')).not.toHaveClass(/is-singing/);
});

for (const width of [320, 390]) {
  test(`on a ${width}px phone the Phrases deck fits the screen, and every control in it is a full-size target`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page);
    await pick(page, 'Bend the ♭7 up to the root').click();
    const panel = phrases(page);
    await expect(panel.getByRole('button', { name: 'Listen' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    // The four tabs share one row.
    const tabs = await page.getByRole('tab').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().top));
    expect(new Set(tabs.map(Math.round)).size).toBe(1);
    const controls = panel.locator('button, select');
    for (let i = 0; i < await controls.count(); i++) {
      const control = controls.nth(i);
      if (!await control.isVisible()) continue;
      const b = (await control.boundingBox())!;
      const name = await control.evaluate(el => el.getAttribute('aria-label') ?? el.textContent);
      expect(b.height, `${name} height`).toBeGreaterThanOrEqual(44);
      expect(b.width, `${name} width`).toBeGreaterThanOrEqual(44);
    }
  });
}
