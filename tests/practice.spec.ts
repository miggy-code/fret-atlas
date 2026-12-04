import { test, expect } from '@playwright/test';

test('practice hides the answers, scores taps, and deals a new round', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Find notes', exact: true }).click();
  const bar = page.getByRole('region', { name: 'Practice drill' });
  await expect(bar).toBeVisible();
  // Every note and outline is hidden until it is found.
  await expect(page.locator('.note-node[data-visible="true"]')).toHaveCount(0);
  await expect(page.locator('.shape-outline')).toHaveCount(0);
  await expect(page.locator('.drill-zone rect').first()).toBeVisible();

  const prompt = async () => (await bar.locator('.drill-prompt').innerText()).replace(/\s+/g, ' ');
  const first = await prompt();

  // A wrong tap shows a cross and resets the streak.
  const ids = await page.locator('.note-node').evaluateAll(nodes => nodes.map(n => n.getAttribute('data-note-id')!));
  const tapUntil = async (want: 'found' | 'miss') => {
    for (const id of ids) {
      const node = page.locator(`[data-note-id="${id}"]`);
      if (await node.getAttribute('data-drill')) continue;
      await node.click();
      if (await node.getAttribute('data-drill') === want) return id;
    }
    throw new Error(`no ${want}`);
  };
  await tapUntil('miss');
  await expect(bar.locator('.drill-feedback')).toContainText("That's");
  await expect(bar.locator('.drill-streak b')).toHaveText('0');

  const found = await tapUntil('found');
  await expect(page.locator(`[data-note-id="${found}"]`)).toHaveAttribute('data-visible', 'true');
  await expect(bar.locator('.drill-streak b')).toHaveText('1');
  await expect(bar.locator('.drill-progress i.done')).toHaveCount(1);

  // Next deals a different prompt; End restores the board and returns to the Practice deck.
  await bar.getByRole('button', { name: 'Next' }).click();
  await expect.poll(prompt).not.toBe(first);
  await bar.getByRole('button', { name: 'End', exact: true }).click();
  await expect(bar).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Find notes', exact: true })).toBeFocused();
  expect(await page.locator('.shape-outline').count()).toBeGreaterThan(0);
  expect(await page.locator('.note-node[data-visible="true"]').count()).toBeGreaterThan(5);
});

test('a finished round celebrates and moves on; the best streak persists', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Find notes', exact: true }).click();
  const bar = page.getByRole('region', { name: 'Practice drill' });
  // Wait for the round to be dealt before counting its targets.
  await expect(bar.locator('.drill-progress')).toBeVisible();
  const total = await bar.locator('.drill-progress i').count();
  // Find the answers by elimination: tap every position until the round is full.
  const ids = await page.locator('.note-node').evaluateAll(nodes => nodes.map(n => n.getAttribute('data-note-id')!));
  let found = 0;
  for (const id of ids) {
    if (found === total) break;
    const node = page.locator(`[data-note-id="${id}"]`);
    await node.click();
    if (await node.getAttribute('data-drill') === 'found') found++;
  }
  await expect(bar).toHaveClass(/is-complete/);
  await expect(bar.locator('.drill-feedback')).toContainText(`All ${total} in`);
  await expect(bar).not.toHaveClass(/is-complete/, { timeout: 3000 });
  await expect(bar).toContainText('1 round');
  const best = await bar.locator('.drill-stats').innerText();
  await page.reload();
  await page.getByRole('tab', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Find notes', exact: true }).click();
  expect(await page.getByRole('region', { name: 'Practice drill' }).locator('.drill-stats').innerText()).toContain(best.match(/Best \d+/)![0]);
});

test('play runs the form up and back with the sounding note lit', async ({ page }) => {
  await page.goto('/');
  const play = page.getByRole('button', { name: 'Play', exact: true });
  await play.click();
  await expect(page.locator('.note-node.is-playing')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.locator('.note-node.is-playing')).toHaveCount(0);
});

test('listening in Explore earns no credit; a play-through in Practice does', async ({ page }) => {
  await page.goto('/');
  const formOne = page.getByRole('button', { name: 'Form 1', exact: true });
  // Explore shows no progress and its Play does not count.
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible({ timeout: 10000 });
  await page.getByRole('tab', { name: 'Practice' }).click();
  await expect(formOne).not.toHaveAttribute('data-progress', 'practiced');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Play through', exact: true }).click();
  await expect(formOne).toHaveAttribute('data-progress', 'practiced', { timeout: 10000 });
  const a = page.getByRole('button', { name: 'A minor: 1 of 5 forms practiced' });
  await expect(a).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Progress' })).toContainText('1 of 5 forms practiced in A minor');
  await page.getByRole('tab', { name: 'Explore' }).click();
  await expect(formOne).not.toHaveAttribute('data-progress');
  await page.getByRole('tab', { name: 'Practice' }).click();
  // Picking a key from the grid switches the study key; progress stays per key.
  await page.getByRole('button', { name: /^C minor: 0 of 5/ }).click();
  await expect(page.getByRole('combobox', { name: 'Key', exact: true })).toHaveValue('0');
  await expect(formOne).not.toHaveAttribute('data-progress', 'practiced');
  await page.reload();
  await page.getByRole('combobox', { name: 'Key', exact: true }).selectOption('9');
  await page.getByRole('tab', { name: 'Practice' }).click();
  await expect(formOne).toHaveAttribute('data-progress', 'practiced');
});

test('selected degree practice gives hints and reveal without scoring, and leaves Explore alone', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Practice' }).click();
  const picks = page.getByRole('group', { name: 'Degrees to find' });
  await expect(picks.getByRole('button', { pressed: true })).toHaveCount(1);
  await picks.getByRole('button').nth(1).click();
  await page.getByRole('button', { name: 'Find selected degrees', exact: true }).click();
  const drill = page.getByRole('region', { name: 'Practice drill' });
  await expect(drill).toBeVisible();
  await drill.getByRole('button', { name: 'Hint' }).click();
  await expect(page.locator('.note-node.is-drill-hint')).toHaveCount(1);
  await expect(drill.getByRole('status')).toContainText('Assisted rounds do not count toward form progress');
  await drill.getByRole('button', { name: 'Reveal' }).click();
  expect(await page.locator('.note-node.is-drill-hint').count()).toBeGreaterThan(0);
  await expect(drill.getByRole('img', { name: /^0 of/ })).toBeVisible();
  await drill.getByRole('button', { name: 'End' }).click();
  await expect(page.getByRole('button', { name: 'Find selected degrees', exact: true })).toBeFocused();
  await expect(picks.getByRole('button', { pressed: true })).toHaveCount(2);
  // Practicing degrees never isolates them on the Explore map.
  await page.getByRole('tab', { name: 'Explore' }).click();
  await expect(page.locator('.tone-chip.isolated')).toHaveCount(0);
});

test('chord targets can be outside scale and connecting restores the original view', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Whole neck', exact: true }).click();
  const connect = page.getByRole('button', { name: 'Connect positions' });
  await connect.click();
  await expect(connect).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Position', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await connect.click();
  await expect(page.getByRole('button', { name: 'Whole neck', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // Choosing a view while connecting leaves the connection view instead of being ignored.
  await connect.click();
  await page.getByRole('button', { name: 'Diagonal', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Diagonal', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Connect positions' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Whole neck', exact: true }).click();
  // The chord chosen in Explore carries over to Practice.
  await page.getByLabel('Chord root').selectOption('1');
  await page.getByLabel('Chord quality').selectOption('major');
  await page.getByRole('tab', { name: 'Practice' }).click();
  await expect(page.getByLabel('Chord root')).toHaveValue('1');
  await page.getByRole('button', { name: 'Find chord tones', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Practice drill' })).toContainText('C♯ major chord');
  await page.getByRole('button', { name: 'End', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Find chord tones', exact: true })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Whole neck', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('Connect positions in Position view is the saved ghost-forms setting', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Connect positions' }).click();
  await expect(page.locator('.shape-ghost-outline').first()).toBeAttached();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Connect positions' })).toHaveAttribute('aria-pressed', 'true');
});

test('connecting ends when the scale stops offering it, and never leaves a disabled view selected', async ({ page }) => {
  await page.goto('/');
  const views = page.getByRole('group', { name: 'Study view' });
  await views.getByRole('button', { name: 'Shape', exact: true }).click();
  await page.getByRole('button', { name: 'Connect positions' }).click();
  await page.getByRole('button', { name: 'Customize notes' }).click();
  await expect(views.locator('button[aria-pressed=true][aria-disabled=true]')).toHaveCount(0);
  await expect(views.getByRole('button', { name: 'Whole neck', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^Back to / }).click();
  await expect(page.getByRole('button', { name: 'Connect positions' })).toHaveAttribute('aria-pressed', 'false');
  await expect(views.getByRole('button', { name: 'Whole neck', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('while connected from another view the Practice deck describes and plays the form on the board', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('group', { name: 'Study view' }).getByRole('button', { name: 'Shape', exact: true }).click();
  await page.getByRole('button', { name: 'Connect positions' }).click();
  await page.getByRole('tab', { name: 'Practice' }).click();
  await expect(page.locator('.deck-context')).toContainText('Form 1');
  await expect(page.getByRole('button', { name: 'Play through' })).toBeEnabled();
});

test('finding degrees stays within the current position', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Find selected degrees', exact: true }).click();
  const drill = page.getByRole('region', { name: 'Practice drill' });
  await expect(drill).toContainText('selected degrees');
  await drill.getByRole('button', { name: 'Reveal' }).click();
  for (const node of await page.locator('.note-node.is-drill-hint').all()) await expect(node).toHaveAttribute('data-active', 'true');
});
