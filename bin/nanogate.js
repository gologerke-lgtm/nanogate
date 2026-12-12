#!/usr/bin/env node
const { createGateway } = require('../index');

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`
NanoGate v1.0.0 - Zero-Dependency API Gateway & Rate Limiter

Usage:
  nanogate --port 8080 --target-port 3000 [--capacity 60] [--refill 1] [--api-key SECRET] [--webhook-secret SECRET]
`);
  process.exit(0);
}

function getFlag(name, fallback) {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const listenPort = Number(getFlag('--port', 8080));
const targetHost = getFlag('--target-host', '127.0.0.1');
const targetPort = Number(getFlag('--target-port', 3000));
const capacity = Number(getFlag('--capacity', 60));
const refillPerSec = Number(getFlag('--refill', 1));
const apiKey = getFlag('--api-key', process.env.NANOGATE_API_KEY || null);
const webhookSecret = getFlag('--webhook-secret', process.env.NANOGATE_WEBHOOK_SECRET || null);

const { server } = createGateway({
  targetHost,
  targetPort,
  capacity,
  refillPerSec,
  apiKey,
  webhookSecret
});

server.listen(listenPort, () => {
  console.log(`[NanoGate] Listening on :${listenPort} -> ${targetHost}:${targetPort} (cap=${capacity}, refill=${refillPerSec}/s)`);
});
