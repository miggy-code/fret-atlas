import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// The studio is in one mode at a time: a tab, and on Practice or Songs perhaps a drill or a recall that takes over the deck.
const SIZES = { wide: { width: 1440, height: 1050 }, phone: { width: 390, height: 844 } };
const tab = (page: Page, name: string) => page.getByRole('tab', { name });
const deck = (page: Page) => page.locator('#deck');
const drillBar = (page: Page) => page.getByRole('region', { name: 'Practice drill' });
const recallBar = (page: Page) => page.getByRole('region', { name: 'Play it back' });
const player = (page: Page) => page.getByRole('region', { name: 'Song player' });

async function open(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto('/');
  await page.getByRole('tab', { name: 'Explore' }).waitFor();
}
async function startDrill(page: Page) {
  await tab(page, 'Practice').click();
  await page.getByRole('button', { name: 'Find notes', exact: true }).click();
  await expect(drillBar(page)).toBeVisible();
}
async function startRecall(page: Page) {
  await tab(page, 'Songs').click();
  await player(page).locator('.song-now').waitFor();
  await player(page).getByRole('button', { name: 'Play it back' }).click();
  await expect(recallBar(page)).toBeVisible();
}
/** One deck, and it is the panel of the selected tab. */
async function oneDeck(page: Page, selected: string) {
  await expect(deck(page)).toHaveCount(1);
  await expect(page.getByRole('tabpanel')).toHaveCount(1);
  await expect(deck(page)).toHaveAttribute('aria-labelledby', `${selected}-tab`);
  await expect(tab(page, selected[0].toUpperCase() + selected.slice(1))).toHaveAttribute('aria-selected', 'true');
}

for (const [name, size] of Object.entries(SIZES)) {
  test.describe(`${name} layout`, () => {
    test('every mode renders exactly one deck', async ({ page }) => {
      await open(page, size);
      await oneDeck(page, 'explore');
      await tab(page, 'Practice').click();
      await oneDeck(page, 'practice');
      await startDrill(page);
      await oneDeck(page, 'practice');
      await startRecall(page);
      await oneDeck(page, 'songs');
      await recallBar(page).getByRole('button', { name: 'End' }).click();
      await oneDeck(page, 'songs');
      await tab(page, 'Phrases').click();
      await oneDeck(page, 'phrases');
    });

    test('a drill takes focus to the deck, and its End button gives focus back to the control that started it', async ({ page }) => {
      await open(page, size);
      await startDrill(page);
      await expect(deck(page)).toBeFocused();
      await drillBar(page).getByRole('button', { name: 'End', exact: true }).click();
      await expect(drillBar(page)).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Find notes', exact: true })).toBeFocused();
    });

    test('a recall takes focus to the deck, and its End button gives focus back to Play it back', async ({ page }) => {
      await open(page, size);
      await startRecall(page);
      await expect(deck(page)).toBeFocused();
      await recallBar(page).getByRole('button', { name: 'End' }).click();
      await expect(recallBar(page)).toHaveCount(0);
      await expect(player(page).getByRole('button', { name: 'Play it back' })).toBeFocused();
    });

    test('leaving a drill or a recall by another tab moves no focus', async ({ page }) => {
      await open(page, size);
      await startDrill(page);
      await tab(page, 'Songs').click();
      await expect(drillBar(page)).toHaveCount(0);
      await expect(tab(page, 'Songs')).toBeFocused();
      await startRecall(page);
      await tab(page, 'Explore').click();
      await expect(recallBar(page)).toHaveCount(0);
      await expect(tab(page, 'Explore')).toBeFocused();
      // Coming back to Songs finds the player, not the recall that was left.
      await tab(page, 'Songs').click();
      await expect(player(page)).toBeVisible();
      await expect(recallBar(page)).toHaveCount(0);
    });
  });
}

// Kept as it was before the mode became one value (Miguel, 2026-12-03); a candidate to make consistent later.
test('choosing Practice again ends a drill, while choosing Songs again keeps a recall', async ({ page }) => {
  await open(page, SIZES.wide);
  await startDrill(page);
  await tab(page, 'Practice').click();
  await expect(drillBar(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Find notes', exact: true })).toBeVisible();
  await startRecall(page);
  await tab(page, 'Songs').click();
  await expect(recallBar(page)).toBeVisible();
});
