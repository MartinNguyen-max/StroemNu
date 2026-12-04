/**
 * Vælg placering: postnummer (eller adresse) → netselskab.
 * Kun postnummeret og netselskabet gemmes – aldrig vejnavn eller husnummer.
 */
import { useEffect, useState, type FormEvent } from 'react';
import type { PriceArea, UserLocation } from '@stroemnu/core';
import { api, ApiError } from '../lib/api';

interface Candidate {
  id: string;
  name: string;
  area: PriceArea;
  status: string;
  share: number;
}

interface Company {
  id: string;
  name: string;
  area: PriceArea;
  status: string;
}

interface Props {
  initial?: UserLocation | null;
  onDone: (location: UserLocation) => void;
  onCancel?: () => void;
}

export function LocationSetup({ initial, onDone, onCancel }: Props) {
  const [query, setQuery] = useState(initial?.postalCode ?? '');
  const [addressSearch, setAddressSearch] = useState(false);
  const [suggestions, setSuggestions] = useState<{ text: string; postalCode: string }[]>([]);
  const [postalCode, setPostalCode] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [allCompanies, setAllCompanies] = useState<Company[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ features: { addressSearch: boolean } }>('/status')
      .then((s) => setAddressSearch(s.features.addressSearch))
      .catch(() => undefined);
  }, []);

  // Adresseforslag (kun hvis serveren har adressesøgning slået til).
  useEffect(() => {
    if (!addressSearch || /^\d{0,4}$/.test(query.trim()) || query.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    const id = window.setTimeout(() => {
      api<{ suggestions: { text: string; postalCode: string }[] }>(
        `/address-search?q=${encodeURIComponent(query.trim())}`,
      )
        .then((r) => setSuggestions(r.suggestions))
        .catch(() => setSuggestions([]));
    }, 250);
    return () => window.clearTimeout(id);
  }, [query, addressSearch]);

  const lookup = async (code: string) => {
    setError(null);
    setBusy(true);
    setSuggestions([]);
    try {
      const r = await api<{ candidates: Candidate[] }>(`/grid-lookup?postalCode=${code}`);
      setPostalCode(code);
      setCandidates(r.candidates);
      if (r.candidates.length === 0) await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'invalid_postal_code'
          ? 'Skriv et dansk postnummer med 4 cifre.'
          : 'Opslaget fejlede. Tjek din forbindelse og prøv igen.',
      );
    } finally {
      setBusy(false);
    }
  };

  const loadAll = async () => {
    const r = await api<{ companies: Company[] }>('/grid-companies');
    setAllCompanies(r.companies);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const code = /\b(\d{4})\b/.exec(query)?.[1];
    if (!code) {
      setError('Skriv et dansk postnummer med 4 cifre.');
      return;
    }
    void lookup(code);
  };

  const choose = (company: { id: string; area: PriceArea } | null, area?: PriceArea) => {
    if (!postalCode) return;
    onDone({
      postalCode,
      gridCompanyId: company?.id ?? null,
      area: company?.area ?? area ?? 'DK1',
    });
  };

  return (
    <div className="stack">
      <form className="field" onSubmit={submit}>
        <label htmlFor="postnr">
          {addressSearch ? 'Din adresse eller dit postnummer' : 'Dit postnummer'}
        </label>
        <div className="row">
          <input
            id="postnr"
            className="input"
            style={{ flex: 1, minWidth: '8rem' }}
            inputMode={addressSearch ? 'text' : 'numeric'}
            autoComplete={addressSearch ? 'street-address' : 'postal-code'}
            maxLength={addressSearch ? 100 : 4}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={addressSearch ? 'Fx Vestergade 1, 8000' : 'Fx 8000'}
          />
          <button className="btn btn-primary" disabled={busy}>
            Find netselskab
          </button>
        </div>
        <p className="hint">
          Netselskabet ejer elnettet der hvor du bor, og dets tarif er en del af din elpris. Vi
          gemmer kun postnummeret.
        </p>
        {suggestions.length > 0 && (
          <ul
            className="stack"
            style={{ listStyle: 'none', padding: 0, margin: 0, gap: '0.25rem' }}
          >
            {suggestions.map((s) => (
              <li key={s.text}>
                <button
                  type="button"
                  className="option"
                  onClick={() => {
                    setQuery(s.text);
                    void lookup(s.postalCode);
                  }}
                >
                  {s.text}
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && <p className="error">{error}</p>}
      </form>

      {candidates && candidates.length > 0 && (
        <div className="stack" role="radiogroup" aria-label="Vælg netselskab">
          <p className="field-label">
            {candidates.length === 1
              ? `Netselskab for ${postalCode}`
              : `${postalCode} dækkes af flere netselskaber. Vælg dit:`}
          </p>
          {candidates.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={initial?.gridCompanyId === c.id}
              className="option"
              onClick={() => choose(c)}
            >
              <span>
                <strong>{c.name}</strong>
                <br />
                <span className="meta">
                  {c.area === 'DK1' ? 'Vestdanmark (DK1)' : 'Østdanmark (DK2)'}
                  {candidates.length > 1
                    ? `, dækker ${Math.round(c.share * 100)} % af postnummeret`
                    : ''}
                </span>
              </span>
              <span aria-hidden="true">Vælg</span>
            </button>
          ))}
          <p className="small muted">
            Netselskaber fundet med data fra{' '}
            <a href="https://stromligning.dk" target="_blank" rel="noreferrer">
              Strømligning
            </a>
            .
          </p>
        </div>
      )}

      {candidates && candidates.length === 0 && allCompanies && (
        <div className="stack">
          <p>
            Vi fandt ikke dit netselskab automatisk. Vælg det på listen, eller vælg bare landsdel.
          </p>
          <select
            className="input"
            defaultValue=""
            onChange={(e) => {
              const c = allCompanies.find((x) => x.id === e.target.value);
              if (c) choose(c);
            }}
          >
            <option value="" disabled>
              Vælg netselskab
            </option>
            {allCompanies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="row">
            <button type="button" className="btn" onClick={() => choose(null, 'DK1')}>
              Vest for Storebælt
            </button>
            <button type="button" className="btn" onClick={() => choose(null, 'DK2')}>
              Øst for Storebælt
            </button>
          </div>
        </div>
      )}

      {onCancel && (
        <div>
          <button type="button" className="btn btn-quiet" onClick={onCancel}>
            Annullér
          </button>
        </div>
      )}
    </div>
  );
}
