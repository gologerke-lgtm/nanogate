const { performance } = require('perf_hooks');
const { TokenBucketLimiter } = require('./src/rate-limiter');
const { signPayload, verifySignature } = require('./src/webhook-auth');

const ITERATIONS = 100_000;
const limiter = new TokenBucketLimiter({ capacity: ITERATIONS + 10, refillPerSec: 1000 });

const t0 = performance.now();
for (let i = 0; i < ITERATIONS; i++) {
  limiter.consume('192.168.1.1', 1, t0);
}
const t1 = performance.now();

const payload = JSON.stringify({ event: 'invoice.paid', amount: 4900 });
const sig = signPayload(payload, 'bench-secret');
const t2 = performance.now();
for (let i = 0; i < ITERATIONS; i++) {
  verifySignature(payload, sig, 'bench-secret');
}
const t3 = performance.now();

console.log(`TokenBucketLimiter: ${Math.round(ITERATIONS / ((t1 - t0) / 1000)).toLocaleString()} ops/sec`);
console.log(`HMAC-SHA256 Verify: ${Math.round(ITERATIONS / ((t3 - t2) / 1000)).toLocaleString()} ops/sec`);
