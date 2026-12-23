// Run against staging only:
//   k6 run -e BASE_URL=https://staging.example.com -e PATH_TO_TEST=/projects -e PEAK=50 load-test.k6.js
// PEAK = expected simultaneous users. The test also runs at twice PEAK.
//
// Signed-in pages: -e USERS_FILE=./users.json, one set of headers per TEST user. Never commit it.
//   Token apps:    [{"Authorization": "Bearer ..."}, ...]
//   Session apps:  [{"Cookie": "laravel_session=...", "X-CSRF-TOKEN": "..."}, ...]
//   Sessions must outlive the 8-minute run. Clerk's own tokens do not.
// Writes: -e METHOD=POST -e BODY='{"name":"load test"}'
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const BASE = __ENV.BASE_URL;
if (!BASE) throw new Error('Set BASE_URL to your staging address');
const PATH = __ENV.PATH_TO_TEST || '/';
const PEAK = Number(__ENV.PEAK || 20);
const METHOD = (__ENV.METHOD || 'GET').toUpperCase();
const BODY = __ENV.BODY || null;
const USERS = __ENV.USERS_FILE ? JSON.parse(open(__ENV.USERS_FILE)) : [];

const throttled = new Rate('throttled_429');
const failed = new Rate('real_failures');

export const options = {
  stages: [
    { duration: '1m', target: PEAK },
    { duration: '3m', target: PEAK },
    { duration: '1m', target: PEAK * 2 },
    { duration: '2m', target: PEAK * 2 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    // Timed on successful responses only: quick 429s would hide slowness.
    'http_req_duration{expected_response:true}': ['p(95)<500'],
    real_failures: ['rate<0.01'],
    // If this fails, you measured the rate limiter and not the app.
    throttled_429: ['rate<0.01'],
  },
};

export default function () {
  const headers = { Accept: 'application/json' };
  if (BODY) headers['Content-Type'] = 'application/json';
  if (USERS.length) Object.assign(headers, USERS[__VU % USERS.length]);
  // Redirects are not followed: a fast sign-in page would look like success.
  const res = http.request(METHOD, `${BASE}${PATH}`, BODY, { headers, redirects: 0 });
  const good = res.status >= 200 && res.status < 300;
  throttled.add(res.status === 429);
  failed.add(!good && res.status !== 429);
  check(res, { 'status is 2xx': () => good });
  sleep(1);
}
