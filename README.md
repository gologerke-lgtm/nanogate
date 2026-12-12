# NanoGate v1.0.0

Zero-dependency Node.js API Gateway, Token-Bucket Rate Limiter, and HMAC-SHA256 Webhook Verifier built on native `node:http` and `node:crypto`.

## Features
- **Token-Bucket Rate Limiter (`src/rate-limiter.js`):** Per-IP burst capacity, continuous refill, `X-RateLimit-*` headers, and automatic `429 Retry-After` responses.
- **Constant-Time Webhook Verification (`src/webhook-auth.js`):** `crypto.timingSafeEqual` HMAC-SHA256 verification compatible with GitHub and Stripe webhook signatures.
- **Bearer Auth & Reverse Proxy (`index.js`):** Protects upstream Node/Python/Go services behind a lightweight single-process gateway.

## Quick Start
    node bin/nanogate.js --port 8080 --target-port 3000 --capacity 60 --refill 1 --api-key my-secret --webhook-secret wh-secret
    node benchmark.js
    npm test
