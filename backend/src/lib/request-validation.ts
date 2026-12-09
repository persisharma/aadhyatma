/** 1 MB limit for JSON endpoints. */
export const MAX_JSON_BODY_SIZE = 1024 * 1024;

export class BodyTooLargeError extends Error {
  readonly actualSize: number;
  readonly maxSize: number;

  constructor(actualSize: number, maxSize: number) {
    super(
      `Request body too large: ${actualSize} bytes exceeds limit of ${maxSize} bytes`
    );
    this.name = "BodyTooLargeError";
    this.actualSize = actualSize;
    this.maxSize = maxSize;
  }
}

export function validateBodySize(
  body: string | null,
  maxSize = MAX_JSON_BODY_SIZE
): void {
  if (body && body.length > maxSize) {
    throw new BodyTooLargeError(body.length, maxSize);
  }
}

export async function readJsonBody<T = unknown>(
  request: Request,
  maxSize = MAX_JSON_BODY_SIZE
): Promise<T> {
  const text = await request.text();
  validateBodySize(text, maxSize);
  return JSON.parse(text) as T;
}
