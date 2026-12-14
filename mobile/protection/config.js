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
  return { ...entry, runtime: version + '-packs1-' + entry.keyHash.slice(0, 16) };
}

function keyFor(config, env = process.env) {
  const value = env.VEDANSH_PACK_KEY;
  if (!digest.test(value) || sha256(Buffer.from(value, 'hex')) !== config.keyHash) {
    throw Error('Missing or incorrect VEDANSH_PACK_KEY for ' + config.runtime);
  }
  return Buffer.from(value, 'hex');
}

function configure(config) {
  const entry = settings(config.version);
  if (!entry) return config;
  return { ...config, android: { ...config.android, runtimeVersion: entry.runtime } };
}

module.exports = { settings, keyFor, configure, sha256 };
