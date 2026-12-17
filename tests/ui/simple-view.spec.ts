import { expect, test } from '@playwright/test';

type Mode = 'Working' | 'Paused' | 'Idle' | 'NeedsAttention';

async function open(page: import('@playwright/test').Page, initial: object) {
  await page.addInitScript((first) => {
    let handler: ((event: { payload: unknown }) => void) | undefined;
    Object.assign(window, {
      __push: (state: unknown) => handler?.({ payload: state }),
      __TAURI__: {
        core: { invoke: async () => first },
        event: {
          listen: async (_name: string, h: (event: { payload: unknown }) => void) => {
            handler = h;
            return () => {};
          },
        },
      },
    });
  }, initial);
  await page.goto('/simple-view.html');
}

const base = { mode: 'Idle' as Mode, reason: null, relay: null, hive: null, task: null };
const running = {
  ...base,
  mode: 'Working' as Mode,
  hive: { hub_url: 'https://hub.example', hive_name: 'Alpha' },
  task: { repository: 'acme/widgets', issue_or_pr: 'Issue #42', elapsed_seconds: 125, progress: 'Analyzing code' },
};

test('a running task shows its hive, repository, issue, elapsed time and progress', async ({ page }) => {
  await open(page, running);
  await expect(page.locator('#task-hive')).toHaveText('Alpha');
  await expect(page.locator('#task-repository')).toHaveText('acme/widgets');
  await expect(page.locator('#task-item')).toHaveText('Issue #42');
  await expect(page.locator('#task-elapsed')).toHaveText(/^2 min \d+ s$/);
  await expect(page.locator('#task-progress')).toHaveText('Analyzing code');
});

test('working, paused, idle and needs-attention are textually and visually distinct', async ({ page }) => {
  await open(page, running);
  const seen = new Map<string, string>();
  for (const [mode, text] of [
    ['Working', 'Working'],
    ['Paused', 'Paused'],
    ['Idle', 'Idle'],
    ['NeedsAttention', 'Needs attention'],
  ] as const) {
    await page.evaluate((s) => (window as any).__push(s), { ...base, mode });
    await expect(page.locator('#mode-label')).toHaveText(text);
    await expect(page.locator('#announce')).toContainText(text);
    const style = await page.locator('#mode').evaluate((el) => {
      const css = getComputedStyle(el, '::before');
      return `${getComputedStyle(el).borderTopStyle}|${css.content}`;
    });
    seen.set(mode, style);
  }
  expect(new Set(seen.values()).size).toBe(4);
});

test('the task details are hidden when no task runs', async ({ page }) => {
  await open(page, base);
  await expect(page.locator('#task')).toBeHidden();
});
