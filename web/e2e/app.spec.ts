import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'correct-horse-battery-42';

let counter = 0;

/** Signs up a fresh user through the UI and returns its credentials. Each test gets its own user. */
async function signUp(page: Page): Promise<{ username: string; password: string }> {
  counter += 1;
  const username = `e2e-${String(Date.now())}-${String(counter)}`;

  await page.goto('/');
  await page.getByRole('button', { name: 'Need an account? Sign up' }).click();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email').fill(`${username}@example.com`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
  return { username, password: PASSWORD };
}

async function addTask(page: Page, title: string) {
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
}

test.describe('task app', () => {
  test('shows the login page to a signed-out visitor', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('signs up and lands on an empty task list', async ({ page }) => {
    await signUp(page);
    await expect(page.getByText('No tasks match. Add one above.')).toBeVisible();
  });

  test('creates, completes, edits and deletes a task', async ({ page }) => {
    await signUp(page);
    const title = `Plan sprint ${String(Date.now())}`;

    await page.getByLabel('Title', { exact: true }).fill(title);
    await page.getByLabel('Priority', { exact: true }).selectOption('high');
    await page.getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByText(title, { exact: true })).toBeVisible();

    await page.getByRole('checkbox', { name: `Mark "${title}" as done` }).click();
    await expect(page.locator('p.line-through', { hasText: title })).toBeVisible();

    // The status is visible on the row and can be set to in progress from the row.
    const statusRow = page.getByRole('listitem').filter({ hasText: title });
    await expect(statusRow.locator('span', { hasText: /^Done$/ })).toBeVisible();
    await statusRow.getByLabel(`Status of "${title}"`).selectOption('in_progress');
    await expect(statusRow.locator('span', { hasText: /^In progress$/ })).toBeVisible();
    await expect(page.locator('p.line-through', { hasText: title })).toHaveCount(0);
    await statusRow.getByLabel(`Status of "${title}"`).selectOption('done');
    await expect(page.locator('p.line-through', { hasText: title })).toBeVisible();

    const edited = `${title} (edited)`;
    await page
      .getByRole('listitem')
      .filter({ hasText: title })
      .getByRole('button', { name: 'Edit' })
      .click();
    await page.getByLabel('Title', { exact: true }).fill(edited);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(edited, { exact: true })).toBeVisible();

    page.once('dialog', (dialog) => void dialog.accept());
    await page
      .getByRole('listitem')
      .filter({ hasText: edited })
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(page.getByText(edited, { exact: true })).toHaveCount(0);
  });

  test('creates a project, files a task under it, filters by it, renames and deletes it', async ({
    page,
  }) => {
    await signUp(page);
    const stamp = String(Date.now());
    const home = `Home ${stamp}`;
    const renamed = `House ${stamp}`;
    const title = `Water plants ${stamp}`;
    const unfiled = `Pay bills ${stamp}`;

    // Create a project from the Projects panel.
    await page.getByLabel('New project name').fill(home);
    await page.getByRole('button', { name: 'Add project' }).click();
    const projectRow = page
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: 'Rename' }) });
    await expect(projectRow.filter({ hasText: home })).toBeVisible();

    // File one task under the project and one without a project.
    await page.getByLabel('Title', { exact: true }).fill(title);
    await page.getByLabel('Project', { exact: true }).selectOption({ label: home });
    await page.getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await addTask(page, unfiled);

    // The project filter keeps only the filed task.
    await page.getByLabel('Filter by project').selectOption({ label: home });
    await expect(page.getByText(unfiled, { exact: true })).toHaveCount(0, { timeout: 5000 });
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await page.getByLabel('Filter by project').selectOption('');
    await expect(page.getByText(unfiled, { exact: true })).toBeVisible();

    // Rename the project. Its tasks show the new name.
    await projectRow.filter({ hasText: home }).getByRole('button', { name: 'Rename' }).click();
    await page.getByLabel(`Rename ${home}`).fill(renamed);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(projectRow.filter({ hasText: renamed })).toBeVisible();
    await expect(page.getByText(`• ${renamed}`, { exact: true })).toBeVisible();

    // A second project with the same name is refused by the server.
    await page.getByLabel('New project name').fill(renamed);
    await page.getByRole('button', { name: 'Add project' }).click();
    await expect(page.getByRole('alert')).toHaveText('You already have a project with this name.');

    // Deleting the project keeps its tasks, which lose the project.
    page.once('dialog', (dialog) => void dialog.accept());
    await projectRow.filter({ hasText: renamed }).getByRole('button', { name: 'Delete' }).click();
    await expect(projectRow.filter({ hasText: renamed })).toHaveCount(0);
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await expect(page.getByText(`• ${renamed}`, { exact: true })).toHaveCount(0);
  });

  test('search narrows the list', async ({ page }) => {
    await signUp(page);
    await addTask(page, 'Buy milk');
    await addTask(page, 'Walk dog');

    await page.getByLabel('Search tasks').fill('milk');
    await expect(page.getByText('Walk dog', { exact: true })).toHaveCount(0, { timeout: 5000 });
    await expect(page.getByText('Buy milk', { exact: true })).toBeVisible();
  });

  test('renders task titles as text, never as markup', async ({ page }) => {
    await signUp(page);
    const payload = '<img src="x" onerror="window.__xss = 1">';
    await addTask(page, payload);

    expect(await page.evaluate(() => (window as { __xss?: number }).__xss)).toBeUndefined();
  });

  test('signs out and back in with the same account', async ({ page }) => {
    const { username, password } = await signUp(page);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();

    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
  });

  test('shows an error for a wrong password', async ({ page }) => {
    const { username } = await signUp(page);
    await page.getByRole('button', { name: 'Sign out' }).click();

    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password').fill('not-the-password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('password reset accepts an email without revealing whether it has an account', async ({
    page,
  }) => {
    await page.goto('/reset-password');
    await page.getByLabel('Email').fill('nobody@example.com');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('status')).toHaveText(/If that email has an account/);
  });
});
