# Offline Android content protection

Draft implementation. No production app version is enrolled by this change. No store upload, OTA publication or Google Play setting change is part of the PR.

## Scope and limits

The goal is to stop copying plain reader files out of an APK. First use of bundled books and search needs no account, service or connectivity. The pack key is present in the native binary. Anyone with sufficient access to a running app or its binary can recover it or capture plaintext. Treat every key as specific to this purpose and runtime. Never reuse an API credential or the Play or Expo signing key. A device-generated Keystore key cannot alone unlock content made before that device installed the app.

Metro skips explicitly licensed chapters, including the 44 Bhagavatam texts with CC BY-SA attribution. Only reachable resources enter a bundle. Static launch imports, navigation manifests, the Vālmīki daily selection, plaintext in other TypeScript sources, audio and remote CDN content are outside that coverage. Existing CDN images and audio still require prior download. No new network dependency is introduced. Do not assume that the package conceals everything visible on screen.

* Reader JSON uses the editorial filter before compression. The app opens a packed chapter at the original module boundary. The native module authenticates the resource identity and bytes with AES-256-GCM. Unchanged bytes produce stable ciphertext within one key version, preserving OTA asset deduplication. The 73 Vālmīki parts keep their async asset path and retry handling. Only encrypted part bytes go to the file cache.
* The native reader validates the installed package and single current signer lazily. Multiple allowed fingerprints support different Play signing keys across devices. It rejects missing or unexpected signers, swapped packs, corrupt tags and oversized decompressed data. A wrong production fingerprint can make readers unusable. Test the actual Play-delivered APK.
* Search keeps numeric posting bitmaps and fold maps. Its encrypted directory and text chunks are opened on demand. The lookup, ranking, stable IDs, saved history and storage schemas are unchanged.
* The release transform renames private functions in Kundali, Lagna and Kundali Yoga, and packs selected interpretation strings. R8 keeps bridge and manifest entry points. The WebP provenance field on bundled library thumbnails is removable XMP metadata. It preserves the existing VP8 pixels and will not survive every conversion or screenshot.
* An OTA cannot remove original files from a previously shipped APK. No protected update targets an older runtime. The Android-specific runtime suffix is based on the registered public configuration. An optional Expo update certificate isolates new iOS runtimes too.

## Prepare a new version

1. Follow RULEBOOK §0.3. Use a fresh store version. Keep Play Automatic protection off under §0.4. Obtain SHA-256 fingerprints for the **app signing** certificates in Play Console, including any older key still used by Play. Never use the upload certificate as a substitute. Separate preview and production registrations.
2. Put a random 32-byte key in a secure build environment as 64 lowercase hex characters named `VEDANSH_PACK_KEY`. Use the same value for the Android store build and its OTA export. The protected export refuses a missing or mismatched key. Keep the value out of Git, command arguments, JS, public Expo settings, build artifacts shared for debugging and chat. Retain each historical key securely for its matching updates.
3. Optionally, on an eligible Expo plan, install the public RSA X.509 update certificate as `mobile/protection/<version>.crt` before registration. Expo config is shared across platforms. Coordinate new Android and iOS builds for signed updates. Store the corresponding private PEM outside the repo. Local pushes use `VEDANSH_OTA_PRIVATE_KEY_PATH`. The manual workflow accepts `VEDANSH_OTA_PRIVATE_KEY` from GitHub secrets and removes the temporary key file after the push. An unsigned runtime continues on its current path. Signing authenticates updates and does not encrypt them.
4. From `mobile`, run `node protection/enrol.js <new-version> <play-sha256> [another-play-sha256]` with the pack key already in the environment. Review the public hashes in `protection/runtimes.json`. Never edit an existing registration. Keep the optional public certificate and registry in the same commit. A protected version must use asset delivery. Match the raw app version in the OTA workflow, which selects the correct config and suffix. Provision the matching pack key for the EAS build environment and the manual workflow. Verify the final environment on the target channel.
5. In a disposable release checkout, run the checks below. Never publish the test fixture. Verify the release export with `node protection/audit.js <android-export-with-assetmap>` using the matching key. Keep source maps and mapping files in private troubleshooting storage. Inspect the final APK for maps, credentials and unexpectedly bundled originals.

## Required verification

From `mobile` after `npm ci`, run:

```sh
node --test protection/pack.test.js
TZ=Asia/Kolkata node --import tsx --test protection/parity.test.js
node protection/check-export.js
node --test ../scripts/tests/ota-push.test.mjs
npm test
```

The export check uses an isolated copy and temporary keys. The JVM test checks the same Java reader as the app. Neither test compiles the Kotlin bridge or exercises Android. Keep the PR draft pending a Play-signed in-place upgrade and first launch in airplane mode, supported Android API tiers and a lower-memory device. Verify cold startup, first and repeat chapter open, search warm-up and queries, all six scripts, Standard and Large, bookmarks, reminders, alarm audio, widgets, Back, restarts and interrupted downloads. Compare startup and search with the previous release on the same hardware. Investigate regressions above 5% and added chapter latency above 50 ms. Verify signed/unsigned OTA isolation and rollback to the matching embedded update. For a bad native key or signer configuration, correct it in a fresh store version. Never downgrade an enrolled runtime to cleartext.
