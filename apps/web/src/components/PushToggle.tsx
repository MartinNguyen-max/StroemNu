import { useEffect, useState } from 'react';
import { disablePush, enablePush, getPushState, sendTestPush, type PushState } from '../lib/push';

/** Slå notifikationer til/fra på denne enhed. */
export function PushToggle() {
  const [state, setState] = useState<PushState | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void getPushState().then(setState);
  }, []);

  if (state === null) return null;

  const turnOn = async () => {
    setMessage(null);
    try {
      setState(await enablePush());
    } catch {
      setMessage('Notifikationer kunne ikke slås til. Prøv igen senere.');
    }
  };

  const turnOff = async () => {
    await disablePush();
    setState('off');
  };

  const test = async () => {
    const n = await sendTestPush().catch(() => 0);
    setMessage(n > 0 ? 'Testbesked sendt.' : 'Testbeskeden kunne ikke sendes.');
  };

  return (
    <div className="panel">
      {state === 'on' && (
        <>
          <p>Notifikationer er slået til på denne enhed.</p>
          <div className="row">
            <button type="button" className="btn" onClick={test}>
              Send testbesked
            </button>
            <button type="button" className="btn btn-quiet" onClick={turnOff}>
              Slå fra
            </button>
          </div>
        </>
      )}
      {state === 'off' && (
        <>
          <p>Slå notifikationer til for at få besked, når det er tid.</p>
          <div>
            <button type="button" className="btn btn-primary" onClick={turnOn}>
              Slå notifikationer til
            </button>
          </div>
        </>
      )}
      {state === 'needs-install' && (
        <p>
          På iPhone virker notifikationer kun, når StrømNu er føjet til hjemmeskærmen. Tryk på
          Del-knappen i Safari og vælg “Føj til hjemmeskærm”, og åbn appen derfra.
        </p>
      )}
      {state === 'denied' && (
        <p>Notifikationer er blokeret. Du kan tillade dem i browserens indstillinger for siden.</p>
      )}
      {state === 'unsupported' && <p>Din browser understøtter ikke notifikationer.</p>}
      {message && <p className="small muted">{message}</p>}
    </div>
  );
}
