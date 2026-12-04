/**
 * Adressesøgning via Dataforsyningen (Klimadatastyrelsen). Kræver gratis token.
 * Bruges kun til at finde postnummeret – adressen gemmes ikke på serveren.
 * Svarformatet tolkes defensivt; se docs/09-skal-verificeres.md.
 */
import { getJson } from './http';

export interface AddressSuggestion {
  text: string;
  postalCode: string;
}

const URL_BASE = 'https://api.dataforsyningen.dk/rest/gsearch/v2.0/adresse';

export async function searchAddresses(query: string, token: string): Promise<AddressSuggestion[]> {
  const params = new URLSearchParams({ q: query, limit: '8', token });
  const data = await getJson<unknown>('Dataforsyningen', `${URL_BASE}?${params}`);
  return parseAddressResponse(data);
}

export function parseAddressResponse(data: unknown): AddressSuggestion[] {
  if (!Array.isArray(data)) return [];
  const out: AddressSuggestion[] = [];
  for (const item of data) {
    if (typeof item !== 'object' || item === null) continue;
    const o = item as Record<string, unknown>;
    const text = firstString(o.visningstekst, o.betegnelse, o.tekst, o.adressebetegnelse);
    if (!text) continue;
    const postal =
      firstString(o.postnummer, o.postnr) ?? /\b(\d{4})\b(?!.*\b\d{4}\b)/.exec(text)?.[1];
    if (!postal || !/^\d{4}$/.test(postal)) continue;
    out.push({ text, postalCode: postal });
  }
  return out;
}

function firstString(...values: unknown[]): string | undefined {
  for (const v of values) {
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number') return String(v);
  }
  return undefined;
}
