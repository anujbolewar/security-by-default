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
