const crypto = require('crypto');

function signPayload(rawBody, secret, prefix = 'sha256=') {
  const digest = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return `${prefix}${digest}`;
}

function verifySignature(rawBody, signatureHeader, secret, prefix = 'sha256=') {
  if (!signatureHeader || typeof signatureHeader !== 'string' || !secret) {
    return false;
  }
  const expected = signPayload(rawBody, secret, prefix);
  const a = Buffer.from(signatureHeader, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = { signPayload, verifySignature };
