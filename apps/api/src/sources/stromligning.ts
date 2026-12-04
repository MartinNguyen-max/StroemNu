/**
 * Adapter til Strømligning (https://stromligning.dk). Licens: CC BY-NC 4.0.
 * Bruges kun til opslag af netselskab ud fra postnummer og til intern kontrol.
 * Se docs/02-datakilder.md – kan udskiftes uden at røre resten af appen.
 */
import { getJson } from './http';

const BASE = 'https://stromligning.dk/api';
const SOURCE = 'Strømligning';

export interface PostalGridCandidate {
  /** Strømlignings id – samme som vores GridCompany.id. */
  id: string;
  /** Andel af postnummerets areal (0–1). */
  share: number;
}

function headers(apiKey?: string): Record<string, string> {
  return apiKey ? { authorization: `Bearer ${apiKey}` } : {};
}

export async function findGridCompaniesByPostalCode(
  postalCode: string,
  apiKey?: string,
): Promise<PostalGridCandidate[]> {
  const data = await getJson<{ id: string; share?: number }[]>(
    SOURCE,
    `${BASE}/suppliers/find?postalCode=${encodeURIComponent(postalCode)}`,
    headers(apiKey),
  );
  return data
    .filter((d) => typeof d.id === 'string')
    .map((d) => ({ id: d.id, share: typeof d.share === 'number' ? d.share : 1 }));
}
