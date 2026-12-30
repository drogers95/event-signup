// 'YYYY-MM-DD' parses as midnight UTC. Without timeZone: 'UTC' anyone west of
// Greenwich would see the day before.
export function formatEventDate(date: string): string {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(date),
  );
}
