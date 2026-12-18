import { PUSH_SYNC_TIMEOUT_MS, runUploadWithRetry } from '../notifications/pushTokenPure';

export async function postBatch(
  endpoint: string,
  apiKey: string,
  body: string,
  installId: string,
  count: number
): Promise<'remove' | 'retry' | 'defer'> {
  let payloadRejected = false;
  let confirmed = false;
  const { outcome } = await runUploadWithRetry({
    attempt: async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), PUSH_SYNC_TIMEOUT_MS);
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${apiKey}`,
          },
          body,
          signal: controller.signal,
        });
        // A maintenance page or login redirect can also return 200. Only
        // consume a partial response accounting for every submitted event.
        confirmed = res.status === 204 || res.status === 201;
        if (res.status === 200) {
          const receipt = await res.json().catch(() => null);
          confirmed = Number.isInteger(receipt?.accepted) && receipt.accepted >= 0 &&
            Array.isArray(receipt.rejected) && receipt.accepted + receipt.rejected.length === count;
        }
        // 400 (invalid), 413 (too large), 422 (unprocessable) describe the body.
        // An auth or route rejection says nothing about the events themselves.
        payloadRejected = res.status === 400 || res.status === 413 || res.status === 422;
        return typeof res.status === 'number' ? res.status : null;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    },
    sleep: (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
    installId,
  });
  if ((outcome === 'accepted' && confirmed) || payloadRejected) return 'remove';
  return outcome === 'retryable' ? 'retry' : 'defer';
}
