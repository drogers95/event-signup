import { expect, test, type Page } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://localhost:8000/api';

async function signUp(page: Page, name: string) {
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(`${name.toLowerCase()}@example.com`);
  await page.getByRole('button', { name: /^(Sign up|Join waitlist)$/ }).click();
}

test('two people race for the last place, then the winner cancels', async ({ browser, request }) => {
  const created = await request.post(`${API_URL}/events`, {
    data: { name: `Race ${Date.now()}`, date: '2099-01-01', capacity: 1 },
  });
  const { data: event } = await created.json();

  const people = await Promise.all(
    ['Ana', 'Ben'].map(async (name) => {
      const page = await (await browser.newContext()).newPage();
      await page.goto(`/events/${event.id}`);
      await expect(page.getByRole('button', { name: 'Sign up', exact: true })).toBeVisible();
      return { name, page };
    }),
  );

  await Promise.all(people.map(({ name, page }) => signUp(page, name)));

  // Which one wins is up to timing. That exactly one does is not.
  const answers = await Promise.all(
    people.map(({ page }) => page.getByText(/^You're (in|number)/).innerText()),
  );
  expect(answers.filter((answer) => answer.includes('Your place is confirmed'))).toHaveLength(1);
  expect(answers.filter((answer) => answer === "You're number 1 on the waitlist.")).toHaveLength(1);

  const winner = people[answers.findIndex((answer) => answer.includes('confirmed'))];
  const loser = people.find((person) => person !== winner)!;

  await winner.page.getByRole('button', { name: `Cancel ${winner.name}'s sign-up` }).click();
  await winner.page.getByRole('button', { name: 'Cancel sign-up', exact: true }).click();

  await expect(
    winner.page.getByText(`${winner.name}'s sign-up is cancelled. ${loser.name} now has a confirmed place.`),
  ).toBeInViewport();
  // The other window finds out by itself.
  await expect(loser.page.getByText(`You're in, ${loser.name}. Your place is confirmed.`)).toBeVisible();
});

test('an organiser creates an event, and a repeated email is refused', async ({ page }) => {
  const name = `Launch ${Date.now()}`;
  await page.goto('/');

  await page.getByRole('button', { name: 'New event' }).click();
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByText('The name field is required.')).toBeVisible();

  await page.getByLabel('Event name').fill(name);
  await page.getByLabel('Date').fill('2099-01-01');
  await page.getByLabel('Number of places').fill('2');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByText(`${name} has been created.`)).toBeInViewport();

  await page.getByRole('link', { name: new RegExp(name) }).click();
  await signUp(page, 'Ana');
  await expect(page.getByText("You're in, Ana. Your place is confirmed.")).toBeInViewport();

  await signUp(page, 'ANA');
  await expect(page.getByText('This email is already signed up for this event.')).toBeInViewport();
  await expect(page.getByText("You're in, Ana. Your place is confirmed.")).toBeHidden();
});

test('new places go to the people waiting, in order', async ({ page, request }) => {
  const created = await request.post(`${API_URL}/events`, {
    data: { name: `Bigger ${Date.now()}`, date: '2099-01-01', capacity: 1 },
  });
  const { data: event } = await created.json();
  for (const name of ['Ana', 'Ben', 'Chloe', 'Dev']) {
    await request.post(`${API_URL}/events/${event.id}/signups`, {
      data: { name, email: `${name.toLowerCase()}@example.com` },
    });
  }
  await page.goto(`/events/${event.id}`);
  await page.getByRole('button', { name: 'Add places' }).click();

  await page.getByLabel('New number of places').fill('1');
  await page.getByRole('button', { name: 'Save places' }).click();
  await expect(page.getByText('Enter a number higher than 1.')).toBeInViewport();

  await page.getByLabel('New number of places').fill('3');
  await page.getByRole('button', { name: 'Save places' }).click();
  await expect(page.getByText('There are now 3 places. 2 people moved off the waitlist.')).toBeInViewport();
  await expect(page.getByText('Confirmed (3)')).toBeVisible();
  await expect(page.getByText('1. Dev')).toBeVisible();
});
