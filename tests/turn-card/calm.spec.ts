import { expect, test, type Page } from '@playwright/test';
import { cards, liveEvent, open, step } from './helpers';

// The calm chat (src/calm-chat.css) is on when the page's HTML carries data-calm-chat, as the packaged build writes it.
const calm = (page: Page) => page.route(url => url.pathname === '/', async route => {
  const response = await route.fetch();
  await route.fulfill({ response, body: (await response.text()).replace('<html', '<html data-calm-chat') });
});

test('the calm chat is plain text on a plain page, with full replies and one closed line per run of tools', async ({ page }) => {
  await calm(page);
  const errors = await open(page);
  const card = cards(page).last();
  await expect(card).toHaveCSS('border-top-width', '0px');
  await expect(card).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(page.locator('.workspace')).not.toHaveAttribute('data-scene');
  await expect(card.locator('.turn-card-more')).toBeHidden();
  const body = card.locator('.turn-card-reply-body');
  await expect.poll(() => body.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
  await expect(card.locator('.turn-activity-summary')).toBeHidden();
  const group = card.locator('.tool-group');
  await expect(group.locator('.tool-group-summary')).toBeVisible();
  await expect(group).not.toHaveAttribute('open');
  await group.locator('.tool-group-summary').click();
  await expect(group.locator('details.tool-trace').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('a running calm turn names its step and keeps its text in order', async ({ page }) => {
  await calm(page);
  await open(page);
  await liveEvent(page, { kind: 'text', text: 'First I read the code.' });
  await liveEvent(page, step('one', 'completed', 'ok'));
  await liveEvent(page, { kind: 'text', text: 'Now I run the tests.' });
  await liveEvent(page, step('two', 'running'));
  const live = page.locator('#stream-region .turn-card.is-live');
  await expect(live.locator('.turn-activity-summary').first()).toBeVisible();
  await expect(live.locator('.turn-activity-label').first()).toHaveAttribute('data-step', 'two');
  await expect(live).toContainText(/First I read the code\.[\s\S]*Now I run the tests\./);
  await expect(live).toHaveCSS('border-top-width', '0px');
});

test('a calm turn that finishes keeps its trace open with the tools folded, and focus stays in its card', async ({ page }) => {
  await calm(page);
  await open(page);
  await page.locator('#prompt').fill('Explain the preview');
  await page.locator('#prompt').press('Enter');
  const live = page.locator('#stream-region .turn-card.is-live'), header = live.locator('.turn-activity-summary').first();
  await expect(header).toBeVisible();
  await header.focus();
  await expect(live).toHaveCount(0, { timeout: 15_000 });
  const saved = cards(page).last();
  await expect(saved.locator(':scope > .turn-activity')).toHaveAttribute('open', '');
  await expect(saved.locator('.tool-group').first()).toBeVisible();
  await expect(saved.locator('.tool-group[open]')).toHaveCount(0);
  await expect.poll(() => saved.evaluate(card => card.contains(document.activeElement))).toBe(true);
});

test('a thread tile is as calm as the thread pane', async ({ page }) => {
  await calm(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const first = (await page.locator('#navigation .task-item.selected').getAttribute('data-id'))!;
  await page.locator('#navigation .task-item:not(.selected)').first().click({ modifiers: ['Meta'] });
  const card = page.locator(`.thread-tile[data-tile="${first}"] .thread-mirror .turn-card:not(.is-live)`).last();
  await expect(card).toHaveCSS('border-top-width', '0px');
  await expect(card).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(card.locator(':scope > .turn-activity > .turn-activity-summary')).toBeHidden();
});
