import { formatEventDate } from '../format-date';

test('shows the calendar date that was stored', () => {
  expect(formatEventDate('2027-01-20').replace(',', '')).toBe('Wednesday 20 January 2027');
});
