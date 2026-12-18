// Enrol a *new* app version only. The registry contains public fingerprints,
// never the encryption key. Never reassign a released runtime to another key.
const crypto = require('node:crypto');
const registry = require('./runtimes.json');
const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');
const digest = /^[a-f0-9]{64}$/;

function settings(version, entries = registry) {
  const entry = entries[version];
  if (!entry) return null;
  if (!/^\d+\.\d+\.\d+$/.test(version) || !digest.test(entry.keyHash) ||
      !Array.isArray(entry.signers) || !entry.signers.length ||
      !entry.signers.every(s => digest.test(s))) throw Error('Invalid Android pack registry');
  if (entry.otaCertificateHash && !digest.test(entry.otaCertificateHash)) throw Error('Invalid OTA certificate hash');
  // A signer, pack key or OTA certificate change must never target an older binary.
  return { ...entry, runtime: version + '-packs1-' + sha256(JSON.stringify(entry)).slice(0, 16) };
}

function keyFor(config, env = process.env) {
  const value = env.VEDANSH_PACK_KEY;
  if (!digest.test(value) || sha256(Buffer.from(value, 'hex')) !== config.keyHash) {
    throw Error('Missing or incorrect VEDANSH_PACK_KEY for ' + config.runtime);
  }
  return Buffer.from(value, 'hex');
}

function configure(config, entries = registry) {
  const entry = settings(config.version, entries);
  if (!entry) return config;
  const next = { ...config, android: { ...config.android, runtimeVersion: entry.runtime } };
  if (entry.otaCertificateHash) {
    // Expo's update signing config is shared. Isolate BOTH new store runtimes.
    const cert = require('node:fs').readFileSync(require('node:path').join(__dirname, config.version + '.crt'));
    if (sha256(cert) !== entry.otaCertificateHash || cert.includes('PRIVATE KEY')) throw Error('Invalid OTA certificate');
    const publicCertificate = new crypto.X509Certificate(cert);
    if (publicCertificate.publicKey.asymmetricKeyType !== 'rsa') throw Error('OTA certificate must be RSA');
    next.ios = { ...config.ios, runtimeVersion: config.version + '-signed-' + entry.otaCertificateHash.slice(0, 16) };
    next.updates = { ...config.updates, codeSigningCertificate: './protection/' + config.version + '.crt',
      codeSigningMetadata: { keyid: 'main', alg: 'rsa-v1_5-sha256' } };
  }
  return next;
}

module.exports = { settings, keyFor, configure, sha256 };
