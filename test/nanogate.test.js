const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { createGateway } = require('../index');
const { signPayload } = require('../src/webhook-auth');

function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
}

test('proxies requests, enforces rate limit 429, and verifies HMAC webhooks', async (t) => {
  const upstream = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, url: req.url }));
  });
  const upstreamPort = await listen(upstream);

  const { server: gw } = createGateway({
    targetPort: upstreamPort,
    capacity: 3,
    refillPerSec: 0.1,
    apiKey: 'secret-token',
    webhookSecret: 'wh-secret'
  });
  const gwPort = await listen(gw);

  t.after(() => {
    gw.close();
    upstream.close();
  });

  // 1. Rejects missing Bearer token
  const r1 = await fetch(`http://127.0.0.1:${gwPort}/api/data`);
  assert.equal(r1.status, 401);

  // 2. Forwards valid Bearer token
  const r2 = await fetch(`http://127.0.0.1:${gwPort}/api/data`, {
    headers: { Authorization: 'Bearer secret-token' }
  });
  assert.equal(r2.status, 200);
  assert.deepEqual(await r2.json(), { ok: true, url: '/api/data' });

  // 3. Verifies valid HMAC webhook signature
  const payload = JSON.stringify({ event: 'payment.succeeded' });
  const sig = signPayload(payload, 'wh-secret');
  const r3 = await fetch(`http://127.0.0.1:${gwPort}/webhooks/stripe`, {
    method: 'POST',
    headers: { 'x-hub-signature-256': sig, 'Content-Type': 'application/json' },
    body: payload
  });
  assert.equal(r3.status, 200);

  // 4. Throttles 4th request with 429
  const r4 = await fetch(`http://127.0.0.1:${gwPort}/api/data`, {
    headers: { Authorization: 'Bearer secret-token' }
  });
  assert.equal(r4.status, 429);
});
