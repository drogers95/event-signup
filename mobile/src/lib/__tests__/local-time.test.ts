import { formatMoment, localToUtc } from '../local-time';

test('a typed time becomes the moment it means on this device', () => {
  expect(localToUtc('2027-03-05T17:00')).toBe(new Date(2027, 2, 5, 17, 0).toISOString());
  expect(localToUtc('2027-03-05 17:00')).toBe(new Date(2027, 2, 5, 17, 0).toISOString());
});

test.each(['', 'soon', '2027-03-05', '2027-02-30T10:00', '2027-03-05T25:00'])(
  '"%s" is left for the server to refuse',
  (typed) => expect(localToUtc(typed)).toBe(typed),
);

test.each([
  [1, '1st'],
  [2, '2nd'],
  [3, '3rd'],
  [4, '4th'],
  [11, '11th'],
  [12, '12th'],
  [13, '13th'],
  [21, '21st'],
  [22, '22nd'],
  [23, '23rd'],
  [30, '30th'],
  [31, '31st'],
])('day %i reads as %s, after the time and its zone', (day, words) => {
  const shown = formatMoment(new Date(2026, 11, day, 9, 5).toISOString());
  expect(shown).toMatch(new RegExp(`^09:05 \\S+ on ${words} December 2026$`));
  expect(shown).not.toContain('GMT+0 ');
});
