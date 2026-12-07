import { expect, test } from '../support/fixtures';
import { expectNoHorizontalOverflow } from '../support/helpers';

test('the shortlist and checkout fit a phone without horizontal scrolling', async ({ page, skills, shortlist }) => {
  await skills.goto();
  await skills.addButton('API testing').tap();
  await shortlist.trigger(1).tap();
  await expect(shortlist.items).toContainText('API testing');
  await shortlist.checkoutButton.tap();
  await expect(shortlist.checkout.email).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('all seven QA skill sets fit on a phone, including the longest preview', async ({ page, skills }) => {
  await skills.goto();
  await expect(skills.starterOptions.getByRole('button')).toHaveCount(7);
  await skills.starter('Head-to-toe testing').tap();
  await expect(skills.starterSkills).toHaveCount(8);
  await expect(skills.addPreset).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('a long shortlist scrolls to checkout and shows one contextual message', async ({ skills, shortlist }) => {
  await skills.goto();
  for (const starter of ['Building meaningful automation', 'Head-to-toe testing']) {
    await skills.starter(starter).tap();
    await skills.addPreset.tap();
  }
  await shortlist.trigger(15).tap();
  await expect(shortlist.items).toHaveCount(15);
  await expect(shortlist.toast).toHaveText('A rather comprehensive QA configuration.');
  await expect(shortlist.dialog.getByText('Ambitious. I like it.')).toBeHidden();
  await shortlist.checkoutButton.tap();
  await expect(shortlist.checkout.count).toHaveText('15');
  await expect(shortlist.checkout.send).toBeVisible();
});
