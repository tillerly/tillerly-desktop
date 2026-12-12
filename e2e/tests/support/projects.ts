import { expect, type Locator, type Page } from '@playwright/test';

// Settings › Projects, as the member drives it on a wide window: the rows in the main pane,
// the project chosen configured in the detail pane beside them.
//
// A project's row, by its repository's name.
export const projectRowOf = (page: Page, name: string): Locator =>
  page.getByRole('listitem', { name });

// The detail pane: the project chosen, and its form.
export const projectDetailOf = (page: Page): Locator =>
  page.getByRole('complementary', { name: 'Project' });

// A project chosen by its row's link, once its detail shows it.
export const chooseProject = async (page: Page, name: string): Promise<Locator> => {
  await projectRowOf(page, name).getByRole('link').click();
  const detail = projectDetailOf(page);
  await expect(detail.getByRole('heading', { name })).toBeVisible();
  return detail;
};
