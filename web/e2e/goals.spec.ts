import { expect, test } from '@playwright/test';
import {
  completeSetup,
  expectNoHorizontalOverflow,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

test('goals, the plan and safe to spend work end to end', async ({ page }, info) => {
  const project = info.project.name;
  await signIn(page, uniquePhone(project));
  await completeSetup(page, 'سلمى');

  await page.goto('/accounts');
  await page.getByRole('button', { name: 'حساب جديد' }).click();
  const account = page.getByRole('dialog');
  await account.getByRole('radio', { name: 'كاش' }).click();
  await account.getByLabel('اسم الحساب').fill('المحفظة');
  await account.getByLabel('الرصيد دلوقتي').fill('5000');
  await account.getByRole('button', { name: 'ضيف الحساب' }).click();
  await expect(account).toBeHidden();

  await page.goto('/');
  await expect(page.getByText('تقدر تصرف النهارده')).toBeVisible();
  await expect(page.getByRole('link', { name: 'ضيف هدف' })).toBeVisible();
  await snapshot(page, 'home-goals', project);

  await page.goto('/goals');
  await expect(page.getByText('لسه معندكش أهداف')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'هدف جديد' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'ضيف الهدف' }).click();
  await expect(dialog.getByText('اكتب اسم للهدف.')).toBeVisible();
  await dialog.getByLabel('اسم الهدف').fill('مصيف الساحل');
  await dialog.getByLabel('المبلغ المطلوب').fill('1000');
  await dialog.getByLabel('هتحوّش كام في الشهر؟').fill('250');
  await snapshot(page, 'goal-dialog', project);
  await dialog.getByRole('button', { name: 'ضيف الهدف' }).click();
  await expect(dialog).toBeHidden();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'goals', project);

  await page
    .getByRole('link', { name: /مصيف الساحل/ })
    .first()
    .click();
  await page.waitForURL(/\/goals\/.+/);
  await expect(page.getByRole('heading', { name: 'مصيف الساحل' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'ضيف فلوس' }).click();
  const deposit = page.getByRole('dialog');
  await deposit.getByLabel('المبلغ').fill('400');
  await deposit.getByRole('button', { name: 'ضيف', exact: true }).click();
  await expect(deposit).toBeHidden();
  await expect(page.getByText('+ 400').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'goal-detail', project);

  await page.getByRole('button', { name: 'اسحب' }).click();
  const withdraw = page.getByRole('dialog');
  await withdraw.getByLabel('المبلغ').fill('100');
  await withdraw.getByRole('button', { name: 'اسحب', exact: true }).click();
  await expect(withdraw).toBeHidden();
  await expect(page.getByText('− 100').first()).toBeVisible();

  await page.getByRole('button', { name: 'ضيف فلوس' }).click();
  const complete = page.getByRole('dialog');
  await complete.getByLabel('المبلغ').fill('700');
  await complete.getByRole('button', { name: 'ضيف', exact: true }).click();
  await expect(complete).toBeHidden();
  await expect(page.getByText('تم').first()).toBeVisible();

  await page.goto('/goals');
  await expect(page.getByText(/خلّصت هدف «مصيف الساحل»/)).toBeVisible();
  await snapshot(page, 'goals-completed', project);

  await page.goto('/plan');
  await expect(page.getByRole('heading', { name: 'خطتك المالية' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'plan', project);
  await page.getByRole('button', { name: 'عدّل الخطة' }).first().click();
  const settings = page.getByRole('dialog');
  await settings.getByRole('radio', { name: /ادخر الأول/ }).click();
  await settings.getByLabel('نسبة الادخار').fill('30');
  await settings.getByRole('button', { name: 'احفظ' }).click();
  await expect(settings).toBeHidden();
  await page.reload();
  await page.getByRole('button', { name: 'عدّل الخطة' }).first().click();
  await expect(page.getByRole('dialog').getByLabel('نسبة الادخار')).toHaveValue('30');
  await settings.getByLabel('تخصيص نسب الخطة').check();
  await settings.getByLabel('ضروريات').fill('60');
  await settings.getByLabel('رغبات').fill('20');
  await settings.getByLabel('ادخار', { exact: true }).fill('10');
  await settings.getByRole('button', { name: 'احفظ' }).click();
  await expect(settings.getByRole('alert')).toContainText('100%');
  await settings.getByLabel('ادخار', { exact: true }).fill('20');
  await settings.getByLabel('نسبة الاستثمار من الادخار').fill('35');
  await settings.getByRole('button', { name: 'احفظ' }).click();
  await expect(settings).toBeHidden();
  if (info.project.name === 'desktop') {
    await expect(page.getByText('60 / 20 / 20', { exact: true })).toBeVisible();
  }
  await page.reload();
  await page.getByRole('button', { name: 'عدّل الخطة' }).first().click();
  await expect(settings.getByLabel('تخصيص نسب الخطة')).toBeChecked();
  await expect(settings.getByLabel('ضروريات')).toHaveValue('60');
  await expect(settings.getByLabel('نسبة الاستثمار من الادخار')).toHaveValue('35');
});

test('the free plan stops at its goal limit with a pointer to the plans', async ({
  page,
}, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'هدى');
  await page.goto('/goals');
  for (const name of ['الأول', 'التاني', 'التالت']) {
    await page.getByRole('button', { name: 'هدف جديد' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('اسم الهدف').fill(name);
    await dialog.getByLabel('المبلغ المطلوب').fill('500');
    await dialog.getByRole('button', { name: 'ضيف الهدف' }).click();
    if (name === 'التالت') {
      await expect(dialog.getByRole('link', { name: 'شوف الخطط' })).toBeVisible();
    } else {
      await expect(dialog).toBeHidden();
    }
  }
});
