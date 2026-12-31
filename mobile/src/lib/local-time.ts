const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Turns a time typed on this device ('2027-03-05T17:00') into the exact moment it means, in UTC.
 * Anything that is not a real time is returned as typed, for the server to refuse.
 */
export function localToUtc(typed: string): string {
  const local = typed.trim().replace(' ', 'T');
  const moment = new Date(local);
  const isReal = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) && localDay(moment) === local.slice(0, 10);

  return isReal ? moment.toISOString() : typed;
}

// Catches 30 February, which some engines quietly turn into 2 March.
function localDay(moment: Date): string {
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
}

function ordinal(day: number): string {
  if (day >= 11 && day <= 13) return `${day}th`;
  return `${day}${['th', 'st', 'nd', 'rd'][day % 10] ?? 'th'}`;
}

/**
 * '12:00 GMT on 31st December 2026', in this device's time zone. The zone is named so that nobody
 * has to guess.
 */
export function formatMoment(utc: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).formatToParts(new Date(utc));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((found) => found.type === type)?.value ?? '';
  const zone = part('timeZoneName').replace(/^GMT\+0$/, 'GMT');

  return `${part('hour')}:${part('minute')} ${zone} on ${ordinal(Number(part('day')))} ${part('month')} ${part('year')}`;
}
