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
  await page.getByLabel('Date', { exact: true }).fill('2099-01-01');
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

test('changing the capacity moves people both ways, in order', async ({ page, request }) => {
  const created = await request.post(`${API_URL}/events`, {
    data: { name: `Resized ${Date.now()}`, date: '2099-01-01', capacity: 1 },
  });
  const { data: event } = await created.json();
  for (const name of ['Ana', 'Ben', 'Chloe', 'Dev']) {
    await request.post(`${API_URL}/events/${event.id}/signups`, {
      data: { name, email: `${name.toLowerCase()}@example.com` },
    });
  }
  await page.goto(`/events/${event.id}`);
  const changeTo = async (capacity: string) => {
    await page.getByRole('button', { name: 'Change capacity' }).click();
    await page.getByLabel('New number of places').fill(capacity);
    await page.getByRole('button', { name: 'Save capacity' }).click();
  };

  await changeTo('3');
  await expect(page.getByText('Capacity is now 3 places. 2 people moved off the waitlist.')).toBeInViewport();
  await expect(page.getByText('1. Dev')).toBeVisible();

  await changeTo('1');
  await expect(page.getByText(/^2 people will lose a confirmed place/)).toBeInViewport();
  await page.getByRole('button', { name: 'Reduce capacity' }).click();
  await expect(page.getByText('Capacity is now 1 place. 2 people moved back to the waitlist.')).toBeInViewport();
  for (const waiting of ['1. Ben', '2. Chloe', '3. Dev']) {
    await expect(page.getByText(waiting)).toBeVisible();
  }
});

test('the last to sign up follows the capacity up and down, and sees it', async ({ page, request }) => {
  const created = await request.post(`${API_URL}/events`, {
    data: { name: `Follow ${Date.now()}`, date: '2099-01-01', capacity: 2 },
  });
  const { data: event } = await created.json();
  for (const name of ['Ana', 'Ben', 'Chloe']) {
    await request.post(`${API_URL}/events/${event.id}/signups`, {
      data: { name, email: `${name.toLowerCase()}@example.com` },
    });
  }
  await page.goto(`/events/${event.id}`);
  const changeTo = async (capacity: string) => {
    await page.getByRole('button', { name: 'Change capacity' }).click();
    await page.getByLabel('New number of places').fill(capacity);
    await page.getByRole('button', { name: 'Save capacity' }).click();
  };

  await signUp(page, 'John');
  await expect(page.getByText("You're number 2 on the waitlist.")).toBeVisible();

  await changeTo('10');
  await expect(page.getByText("You're in, John. Your place is confirmed.")).toBeVisible();

  await changeTo('2');
  await page.getByRole('button', { name: 'Reduce capacity' }).click();
  await expect(page.getByText("You're number 2 on the waitlist.")).toBeVisible();
  await expect(page.getByText('2. John')).toBeVisible();

  // Someone else cancels John. The page finds out by itself.
  const { data: latest } = await (await request.get(`${API_URL}/events/${event.id}`)).json();
  await request.post(`${API_URL}/signups/${latest.waitlist[1].id}/cancel`);
  await expect(page.getByText('John is no longer signed up for this event.')).toBeVisible();
});

test('an open page closes by itself at the closing time, and nobody is left waiting', async ({ page, request }) => {
  const created = await request.post(`${API_URL}/events`, {
    data: {
      name: `Closing ${Date.now()}`,
      date: '2099-01-01',
      capacity: 1,
      closes_at: new Date(Date.now() + 15_000).toISOString(),
    },
  });
  const { data: event } = await created.json();
  await request.post(`${API_URL}/events/${event.id}/signups`, { data: { name: 'Ana', email: 'ana@example.com' } });
  await page.goto(`/events/${event.id}`);
  await signUp(page, 'Ben');
  await expect(page.getByText("You're number 1 on the waitlist.")).toBeVisible();

  // Nobody touches anything. The closing time arrives.
  await expect(page.getByText('Sign-ups have closed, and Ben did not get a place.')).toBeVisible({ timeout: 40_000 });
  await expect(page.getByText('1 person on the waitlist did not get a place.')).toBeVisible();
  await expect(page.getByLabel('Email')).toBeHidden();
  await expect(page.getByText(/^Waitlist/)).toBeHidden();
  const late = await request.post(`${API_URL}/events/${event.id}/signups`, {
    data: { name: 'Chloe', email: 'chloe@example.com' },
  });
  expect(late.status()).toBe(409);

  await page.getByRole('button', { name: 'Reopen sign-ups' }).click();
  await expect(page.getByText('1. Ben')).toBeVisible();

  await page.getByRole('button', { name: 'Close sign-ups' }).click();
  await expect(page.getByText(/^1 person on the waitlist will not get a place/)).toBeInViewport();
  await page.getByRole('button', { name: 'Close now' }).click();
  await expect(page.getByRole('button', { name: 'Reopen sign-ups' })).toBeInViewport();
});

test('a closing time set in New York is the same moment in Mumbai', async ({ browser, request }) => {
  const name = `Zones ${Date.now()}`;
  const newYork = await (await browser.newContext({ timezoneId: 'America/New_York' })).newPage();
  await newYork.goto('/');
  await newYork.getByRole('button', { name: 'New event' }).click();
  await newYork.getByLabel('Event name').fill(name);
  await newYork.getByLabel('Date', { exact: true }).fill('2099-01-10');
  await newYork.getByLabel('Number of places').fill('2');
  await newYork.getByLabel('Closing time on that date (optional, your time)').fill('21:00');
  await newYork.getByRole('button', { name: 'Create event' }).click();
  await expect(newYork.getByText(`${name} has been created.`)).toBeInViewport();
  await newYork.getByRole('link', { name: new RegExp(name) }).click();
  await newYork.waitForURL(/\/events\/\d+$/);
  // The list stays loaded behind the event, and shows the time too.
  await expect(
    newYork.getByText(/^Sign-ups close at 21:00 .* on 10th January 2099/).filter({ visible: true }),
  ).toBeVisible();

  // 21:00 in New York is 02:00 the next day in UTC, and 07:30 in Mumbai.
  const id = newYork.url().split('/').pop();
  const { data: event } = await (await request.get(`${API_URL}/events/${id}`)).json();
  expect(event.closes_at).toBe('2099-01-11T02:00:00Z');

  const mumbai = await (await browser.newContext({ timezoneId: 'Asia/Kolkata' })).newPage();
  await mumbai.goto(`/events/${id}`);
  await expect(
    mumbai.getByText(/^Sign-ups close at 07:30 .* on 11th January 2099/).filter({ visible: true }),
  ).toBeVisible();

  // Half a time is refused, not taken as "now" or ignored.
  await mumbai.getByRole('button', { name: 'Change closing time' }).click();
  await mumbai.getByLabel('Sign-ups close (your time)').pressSequentially('05');
  await mumbai.getByRole('button', { name: 'Save closing time' }).click();
  await expect(mumbai.getByText('Enter a valid closing date and time.')).toBeInViewport();
  await mumbai.getByRole('button', { name: 'Remove closing time' }).click();
  await expect(mumbai.getByRole('button', { name: 'Set closing time' })).toBeVisible();
});
