// Run locally for a NEW app version. Only public fingerprints are committed.
// Never pass the pack key in process arguments or via EXPO_PUBLIC_*.
const fs = require('node:fs');
const path = require('node:path');
const { settings, sha256 } = require('./config');
const entries = require('./runtimes.json');

function enrol(version, signers, key, cert) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error('Supply a random 32-byte hex VEDANSH_PACK_KEY');
  const entry = {
    keyHash: sha256(Buffer.from(key, 'hex')),
    signers: signers.map(s => s.toLowerCase().replace(/:/g, '')),
  };
  if (cert) entry.otaCertificateHash = sha256(cert);
  settings(version, { [version]: entry });
  return entry;
}

if (require.main === module) {
  const [version, ...signers] = process.argv.slice(2);
  if (entries[version]) throw Error('Runtime is already enrolled');
  const file = path.join(__dirname, version + '.crt');
  entries[version] = enrol(version, signers, process.env.VEDANSH_PACK_KEY,
    fs.existsSync(file) ? fs.readFileSync(file) : null);
  fs.writeFileSync(path.join(__dirname, 'runtimes.json'), JSON.stringify(entries, null, 2) + '\n');
}
module.exports = { enrol };
