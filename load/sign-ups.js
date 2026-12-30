// 10,000 people sign up for one event with 500 places, through the whole API.
// Run with ./dev load, which uses a database of its own.
import { check } from 'k6';
import http from 'k6/http';

const API_URL = __ENV.API_URL || 'http://localhost:8010/api';
const PEOPLE = Number(__ENV.PEOPLE || 10000);
const PLACES = 500;
const JSON_HEADERS = { headers: { 'Content-Type': 'application/json', Accept: 'application/json' } };

export const options = {
  scenarios: {
    rush: { executor: 'shared-iterations', vus: Number(__ENV.AT_ONCE || 100), iterations: PEOPLE, maxDuration: '15m' },
  },
  thresholds: { checks: ['rate==1'] },
};

export function setup() {
  const event = { name: 'Rush', date: '2099-01-01', capacity: PLACES };
  return http.post(`${API_URL}/events`, JSON.stringify(event), JSON_HEADERS).json('data.id');
}

export default function (eventId) {
  const person = { name: 'Someone', email: `person-${__VU}-${__ITER}@example.com` };
  const response = http.post(`${API_URL}/events/${eventId}/signups`, JSON.stringify(person), JSON_HEADERS);
  check(response, { 'signed up': (r) => r.status === 201 });
}

export function teardown(eventId) {
  const page = http.get(`${API_URL}/events/${eventId}`);
  console.log(`Event page with ${PEOPLE} people: ${Math.round(page.timings.duration)} ms, ${Math.round(page.body.length / 1024)} KB`);
  const event = page.json('data');
  check(event, {
    'exactly 500 confirmed': (e) => e.confirmed.length === PLACES,
    'everyone else is waiting': (e) => e.waitlist.length === PEOPLE - PLACES,
  });
}
