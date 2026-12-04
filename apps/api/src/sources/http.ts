/** Fejl fra en ekstern kilde. */
export class SourceError extends Error {
  constructor(
    readonly source: string,
    readonly status: number,
    message: string,
  ) {
    super(`${source}: ${message} (HTTP ${status})`);
  }
}

export const USER_AGENT = 'StroemNu/0.1 (+https://github.com/stroemnu)';

export async function getJson<T>(
  source: string,
  url: string,
  headers: Record<string, string> = {},
): Promise<T> {
  const res = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'application/json', ...headers },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new SourceError(source, res.status, body.slice(0, 200));
  }
  return (await res.json()) as T;
}
