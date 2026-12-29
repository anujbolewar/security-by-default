'use strict';

const { SecurityEngine } = require('./index.js');

function check(condition, name) {
  if (!condition) throw new Error(name);
  console.log('PASS', name);
}

function run(req, options) {
  const events = [];
  const headers = {};
  const engine = new SecurityEngine({ onEvent: event => events.push(event), ...options });
  let calls = 0;
  let status = 0;
  const res = {
    setHeader(key, value) { headers[key] = value; },
    end(body) {
      calls++;
      status = this.statusCode;
      if (body !== '{"error":"Request rejected"}') throw new Error('Unexpected response');
    },
  };
  engine.middleware()(req, res, () => { calls++; status = 200; });
  if (calls !== 1) throw new Error('Expected one outcome');
  return { status, headers, events };
}

const clean = run({ url: '/', query: { name: "O'Brien" } });
check(clean.status === 200 && !clean.events.length, 'ordinary request');
check(clean.headers['X-Content-Type-Options'] === 'nosniff', 'security headers');
const sample = { body: { items: ['<script>private</script>'] } };
const blocked = run(sample);
check(blocked.status === 403 && blocked.events[0].blocked, 'nested JSON');
check(!JSON.stringify(blocked.events).includes('private'), 'no body in event');
const monitored = run(sample, { mode: 'monitor' });
check(monitored.status === 200 && monitored.events[0].blocked === false, 'monitor');
const query = { query: { search: 'UNION ALL SELECT' } };
check(run(query, { riskThreshold: 0.8 }).status === 403, 'inclusive threshold');
check(run(query, { riskThreshold: 0.85 }).status === 200, 'higher threshold');
check(run({ ...query, ...sample }, { riskThreshold: 0.85 }).status === 403, 'highest risk');
check(run({ originalUrl: '/files/%2e%2e%2fexample' }).status === 403, 'encoded path');
check(run({ url: '/%zz' }).status === 400, 'malformed encoding');
check(run({ body: 'x'.repeat(65537) }).status === 413, 'size cap');
const cyclic = {};
cyclic.child = cyclic;
check(run({ body: cyclic }).status === 413, 'depth cap');
check(run({ body: Array(2049).fill(1) }).status === 413, 'node cap');
for (const options of [{ mode: 'typo' }, { riskThreshold: NaN }, { policy: true }]) {
  let rejected = false;
  try { new SecurityEngine(options); } catch { rejected = true; }
  check(rejected, 'invalid ' + Object.keys(options)[0]);
}

const origin = 'https://shop.example';
const post = { method: 'POST', headers: { origin, 'x-csrf-token': 'match' } };
const csrf = { csrfOrigins: [origin], csrfToken: () => 'match' };
check(run(post, csrf).status === 200, 'session token');
check(run({ method: 'POST' }, csrf).status === 403, 'missing origin');
check(run({ method: 'PUT', headers: { origin } }, csrf).status === 403, 'missing token');
check(run(post, { ...csrf, csrfToken: () => 'other' }).status === 403, 'wrong token');
check(run(post, { csrfOrigins: ['https://other.example'] }).status === 403, 'wrong origin');
check(run({ method: 'GET' }, csrf).status === 200, 'safe request');
check(run({ method: 'DELETE' }, { ...csrf, mode: 'monitor' }).status === 200, 'monitor csrf');
const original = Date.now;
let now = 100;
Date.now = () => now;
const guard = new SecurityEngine({ rateLimit: { max: 1, windowMs: 1000 }, onEvent() {} });
function visit(ip, mode = guard) {
  const res = { setHeader(k, v) { this[k] = v; }, end() {} };
  mode.middleware()({ ip }, res, () => { res.statusCode = 200; });
  return res;
}
check(visit('a').statusCode === 200 && visit('b').statusCode === 200, 'distinct clients');
const denied = visit('a');
check(denied.statusCode === 429 && denied['Retry-After'] === '1', 'rate limit');
now += 1000;
check(visit('a').statusCode === 200, 'rate reset');
Date.now = original;
