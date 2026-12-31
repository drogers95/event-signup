import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { createQueryClient } from '@/lib/query-client';

import { availabilityLabel } from '../availability';
import { EventDetailView } from '../components/event-detail-view';
import type { EventDetail, Signup } from '../types';

const ana: Signup = { id: 1, name: 'Ana', email_masked: 'a***@example.com', status: 'confirmed' };

const event: EventDetail = {
  id: 3,
  name: 'Founders Breakfast',
  date: '2027-01-20',
  capacity: 2,
  places_left: 1,
  waitlist_count: 0,
  not_placed_count: 0,
  closes_at: null,
  is_open: true,
  is_past: false,
  confirmed: [ana],
  waitlist: [],
};

const fetchMock = jest.fn();
const client = createQueryClient();

function answer(status: number, body: unknown) {
  fetchMock.mockResolvedValue({ ok: status < 400, status, json: async () => body });
}

function view(changes: Partial<EventDetail>) {
  return (
    <QueryClientProvider client={client}>
      <EventDetailView event={{ ...event, ...changes }} />
    </QueryClientProvider>
  );
}

async function show(changes: Partial<EventDetail> = {}) {
  return render(view(changes));
}

async function signUp(button: string) {
  await fireEvent.changeText(screen.getByLabelText('Your name'), 'Ben');
  await fireEvent.changeText(screen.getByLabelText('Email'), 'ben@example.com');
  await fireEvent.press(screen.getByRole('button', { name: button }));
}

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
});

afterEach(() => client.clear());

test('the button offers the waitlist once the event is full', async () => {
  await show({ places_left: 0 });

  expect(screen.getByRole('button', { name: 'Join waitlist' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Sign up' })).toBeNull();
});

test('the message follows the status from the server, not the places shown', async () => {
  answer(201, { data: { id: 9, name: 'Ben', email_masked: 'b***@example.com', status: 'waitlisted' } });
  await show({ places_left: 1 });

  await signUp('Sign up');

  expect(await screen.findByText("You're on the waitlist.")).toBeTruthy();
});

test('the message follows the person as the lists change', async () => {
  const ben: Signup = { id: 9, name: 'Ben', email_masked: 'b***@example.com', status: 'confirmed' };
  answer(201, { data: ben });
  const { rerender } = await show();
  await signUp('Sign up');
  await rerender(view({ confirmed: [ana, ben] }));
  expect(await screen.findByText("You're in, Ben. Your place is confirmed.")).toBeTruthy();

  await rerender(view({ waitlist: [{ ...ben, status: 'waitlisted' }] }));
  expect(screen.getByText("You're number 1 on the waitlist.")).toBeTruthy();

  await rerender(view({}));
  expect(screen.getByText('Ben is no longer signed up for this event.')).toBeTruthy();
  expect(screen.queryByText(/^You're/)).toBeNull();
});

test('a new attempt clears the message from the last one', async () => {
  answer(201, { data: { id: 9, name: 'Ben', email_masked: 'b***@example.com', status: 'waitlisted' } });
  await show();
  await signUp('Sign up');
  await screen.findByText("You're on the waitlist.");

  answer(422, { message: 'Invalid.', errors: { email: ['This email is already signed up for this event.'] } });
  await signUp('Sign up');

  await screen.findByText('This email is already signed up for this event.');
  expect(screen.queryByText("You're on the waitlist.")).toBeNull();
});

test('a rejected email is explained under its field and nothing typed is lost', async () => {
  answer(422, { message: 'Invalid.', errors: { email: ['This email is already signed up for this event.'] } });
  await show();

  await signUp('Sign up');

  expect(await screen.findByText('This email is already signed up for this event.')).toBeTruthy();
  expect(screen.getByLabelText('Email').props.value).toBe('ben@example.com');
});

test('cancelling asks first, then says who was promoted', async () => {
  answer(200, { data: { cancelled: { ...ana, status: 'cancelled' }, promoted: { ...ana, id: 2, name: 'Chloe' } } });
  await show();

  await fireEvent.press(screen.getByRole('button', { name: "Cancel Ana's sign-up" }));
  expect(fetchMock).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel sign-up' }));

  expect(
    await screen.findByText("Ana's sign-up is cancelled. Chloe now has a confirmed place."),
  ).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByText('Sign-up cancelled')).toBeNull();
});

async function changeCapacity(capacity: string) {
  await fireEvent.press(screen.getByRole('button', { name: 'Change capacity' }));
  await fireEvent.changeText(screen.getByLabelText('New number of places'), capacity);
  await fireEvent.press(screen.getByRole('button', { name: 'Save capacity' }));
}

test('raising the capacity says how many people got a place', async () => {
  answer(200, { data: { event: { ...event, capacity: 5 }, promoted_count: 2, moved_back_count: 0 } });
  await show();

  await changeCapacity('5');

  expect(await screen.findByText('Capacity is now 5 places. 2 people moved off the waitlist.')).toBeTruthy();
});

test('lowering it asks first when someone would lose a place', async () => {
  answer(200, { data: { event: { ...event, capacity: 1 }, promoted_count: 0, moved_back_count: 1 } });
  await show({ confirmed: [ana, { ...ana, id: 2, name: 'Ben' }], places_left: 0 });

  await changeCapacity('1');
  expect(screen.getByText(/^1 person will lose a confirmed place/)).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Reduce capacity' }));

  expect(await screen.findByText('Capacity is now 1 place. 1 person moved back to the waitlist.')).toBeTruthy();
});

test('a past event has no form and no buttons', async () => {
  await show({ is_open: false, is_past: true });

  expect(screen.queryByLabelText('Email')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
});

const closed = { is_open: false, closes_at: '2027-01-10T12:00:00Z', waitlist: [], waitlist_count: 0 };

test('closing asks first, says who misses out, and sends no time', async () => {
  answer(200, { data: { ...event, ...closed } });
  await show({ waitlist: [{ ...ana, id: 2, status: 'waitlisted' }] });

  await fireEvent.press(screen.getByRole('button', { name: 'Close sign-ups' }));
  expect(screen.getByText(/^1 person on the waitlist will not get a place/)).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole('button', { name: 'Close now' }));
  expect(fetchMock.mock.calls[0][0]).toMatch(/\/events\/3\/close$/);
  expect(fetchMock.mock.calls[0][1].body).toBe('{}');
});

test('a blank closing time is sent as blank, not left out', async () => {
  answer(422, { message: 'x', errors: { closes_at: ['Enter a closing date and time.'] } });
  await show();

  await fireEvent.press(screen.getByRole('button', { name: 'Set closing time' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Save closing time' }));

  expect(await screen.findByText('Enter a closing date and time.')).toBeTruthy();
  expect(fetchMock.mock.calls[0][1].body).toBe('{"closes_at":""}');
});

test('once closed there is no sign-up or waitlist, but people can cancel', async () => {
  await show({ ...closed, not_placed_count: 2 });

  expect(screen.getByText('2 people on the waitlist did not get a place.')).toBeTruthy();
  expect(screen.queryByLabelText('Email')).toBeNull();
  expect(screen.queryByText(/^Waitlist/)).toBeNull();
  expect(screen.getByRole('button', { name: "Cancel Ana's sign-up" })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Reopen sign-ups' })).toBeTruthy();
});

test('someone waiting when sign-ups close is told they missed out', async () => {
  const ben: Signup = { id: 9, name: 'Ben', email_masked: 'b***@example.com', status: 'waitlisted' };
  answer(201, { data: ben });
  const { rerender } = await show();
  await signUp('Sign up');
  await rerender(view({ waitlist: [ben] }));
  expect(await screen.findByText("You're number 1 on the waitlist.")).toBeTruthy();

  await rerender(view(closed));

  expect(screen.getByText('Sign-ups have closed, and Ben did not get a place.')).toBeTruthy();
});

test('closed reads the same whether sign-ups were closed or the event is over', () => {
  expect(availabilityLabel({ ...event, is_open: false, is_past: false })).toBe('Closed');
  expect(availabilityLabel({ ...event, is_open: false, is_past: true })).toBe('Closed');
});
