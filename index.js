const http = require('http');
const { TokenBucketLimiter } = require('./src/rate-limiter');
const { verifySignature } = require('./src/webhook-auth');

function createGateway({
  targetHost = '127.0.0.1',
  targetPort = 3000,
  capacity = 60,
  refillPerSec = 1,
  apiKey = null,
  webhookSecret = null,
  webhookPathPrefix = '/webhooks'
} = {}) {
  const limiter = new TokenBucketLimiter({ capacity, refillPerSec });

  const server = http.createServer((req, res) => {
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    const rate = limiter.consume(clientIp, 1);

    res.setHeader('X-RateLimit-Limit', String(rate.limit));
    res.setHeader('X-RateLimit-Remaining', String(rate.remaining));

    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Too Many Requests', retryAfterSec: rate.retryAfterSec }));
      return;
    }

    if (apiKey && !req.url.startsWith(webhookPathPrefix)) {
      const auth = req.headers['authorization'] || '';
      if (auth !== `Bearer ${apiKey}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized: invalid or missing Bearer token' }));
        return;
      }
    }

    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const rawBody = Buffer.concat(chunks);

      if (webhookSecret && req.url.startsWith(webhookPathPrefix)) {
        const sig = req.headers['x-hub-signature-256'] || req.headers['x-signature'];
        if (!verifySignature(rawBody, sig, webhookSecret)) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid webhook HMAC signature' }));
          return;
        }
      }

      const proxyReq = http.request(
        {
          hostname: targetHost,
          port: targetPort,
          path: req.url,
          method: req.method,
          headers: {
            ...req.headers,
            host: `${targetHost}:${targetPort}`,
            'content-length': rawBody.length
          }
        },
        (proxyRes) => {
          res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
          proxyRes.pipe(res);
        }
      );

      proxyReq.on('error', (err) => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Bad Gateway', detail: err.message }));
      });

      if (rawBody.length > 0) proxyReq.write(rawBody);
      proxyReq.end();
    });
  });

  return { server, limiter };
}

module.exports = { createGateway };
