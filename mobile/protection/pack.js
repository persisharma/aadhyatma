// Build-only. AES-256-GCM, fixed version and per-resource additional data.
// A separate HMAC key makes nonces deterministic for EAS asset deduplication.
// A changed identity or compressed plaintext selects a new 96-bit nonce.
const { createCipheriv, createHmac } = require('node:crypto');
const { deflateSync } = require('node:zlib');

function pack(key, id, bytes) {
  if (!bytes.length || bytes.length > 8 * 1024 * 1024) throw Error('Invalid content length: ' + id);
  const compressed = deflateSync(bytes, { level: 9 });
  const aad = Buffer.from('vedansh-1/' + id);
  const nonceKey = createHmac('sha256', key).update('vedansh-nonce-1').digest();
  const nonce = createHmac('sha256', nonceKey).update(aad).update('\0').update(compressed).digest().subarray(0, 12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(aad);
  return Buffer.concat([nonce, cipher.update(compressed), cipher.final(), cipher.getAuthTag()]).toString('base64');
}

module.exports = { pack };
