import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

type Heard = { midi: number; level: number; moves: { midi: number }[] };
const phrases = (page: Page) => page.getByRole('region', { name: 'Phrases' });
async function listenIn(page: Page) {
  await page.route(/\/src\/components\/audio\.ts/, async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/export function pluck\(([^)]*)\)\s*\{/, match => `${match} (window.__plucks ??= []).push({ midi: arguments[0], level: arguments[2] ?? 1, moves: arguments[3] ?? [] });`);
    expect(body).toContain('__plucks');
    await route.fulfill({ response, body });
  });
}
const heard = (page: Page) => page.evaluate(() => { const plucks = (window as any).__plucks ?? []; (window as any).__plucks = []; return plucks as Heard[]; });
const melody = async (page: Page) => (await heard(page)).filter(p => p.level > .5);
const OPEN = [64, 59, 55, 50, 45, 40];
const midiOf = (id: string) => { const [string, fret] = id.split(':').map(Number); return OPEN[string - 1] + fret; };
const lit = (page: Page) => page.locator('.note-node.is-playing').getAttribute('data-note-id').then(id => id!);

async function choose(page: Page, title: string) {
  await listenIn(page);
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Scale' }).waitFor();
  await page.getByRole('tab', { name: 'Phrases' }).click();
  await phrases(page).getByRole('button', { name: title, exact: true }).click();
}

test('a hammer-on is heard as the string ringing on into the next note, and drawn as an arc', async ({ page }) => {
  await choose(page, 'Hammer and pull in the box');
  const panel = phrases(page);
  // A minor, form 1: A on the low E string, then hammered up to the C.
  await expect.poll(() => lit(page)).toBe('6:5');
  // The hammer up and the pull-off back share one arc, labelled as tab writes them.
  await expect(page.locator('.song-move[data-kind="hammer"]').first()).toHaveText('h p');
  await heard(page);
  await panel.getByRole('button', { name: 'Next note' }).click();
  await expect.poll(() => lit(page)).toBe('6:8');
  // Stepping onto a hammered note plays the hammer: the A picked, then the string moved up to the C without a new pick.
  expect(await melody(page)).toEqual([{ midi: 45, level: 1, moves: [expect.objectContaining({ midi: 48 })] }]);
  await expect(panel.locator('.phrase-now')).toContainText('hammer-on');

  // Listening picks once for each run of linked notes: nine notes, five picks.
  await panel.getByRole('button', { name: 'Previous note' }).click();
  await heard(page);
  await panel.getByRole('button', { name: 'Listen' }).click();
  await expect.poll(async () => (await page.evaluate(() => ((window as any).__plucks ?? []) as Heard[])).filter(p => p.level > .5).length).toBe(5);
  await panel.getByRole('button', { name: 'Stop' }).click();
});

test('a bend lights the fret pressed and is heard at its target, and a lick names the forms it lies in', async ({ page }) => {
  await choose(page, 'Bend the ♭7 up to the root');
  const panel = phrases(page);
  // The G on the B string, bent a whole step up to the A.
  await expect.poll(() => lit(page)).toBe('2:8');
  await expect(page.locator('.song-bend')).toContainText('full');
  await panel.getByRole('button', { name: 'Next note' }).click();
  await expect(panel.locator('.phrase-now')).toContainText('Note 2');
  await heard(page);
  await panel.getByRole('button', { name: 'Previous note' }).click();
  await expect(panel.locator('.phrase-now')).toContainText('Note 1');
  const [bend] = await melody(page);
  expect(bend.midi, 'the fret pressed').toBe(midiOf('2:8'));
  expect(bend.moves.map(m => m.midi), 'up to the A').toEqual([midiOf('2:8') + 2]);
  await expect(panel.locator('.phrase-now')).toContainText('bent up to');

  // This lick lies in forms 1, 3, 4 and 5; in form 2 the panel says so and offers the nearest form.
  await page.getByRole('button', { name: 'Form 2', exact: true }).click();
  await expect(panel).toContainText('forms 1, 3, 4 and 5');
  await expect(page.locator('.fretboard')).not.toHaveClass(/is-singing/);
  await panel.getByRole('button', { name: 'Play it in form 1' }).click();
  await expect(page.getByRole('button', { name: 'Form 1', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => lit(page)).toBe('2:8');
});
