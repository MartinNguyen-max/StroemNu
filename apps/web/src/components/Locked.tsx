import type { ReactNode } from 'react';
import { Link } from '../lib/router';
import { LockIcon } from './icons';

/** Vises hvor en funktion kræver login. */
export function Locked({ children }: { children: ReactNode }) {
  return (
    <div className="panel locked" role="note">
      <LockIcon />
      <div className="stack">
        <p>{children}</p>
        <div>
          <Link to="/indstillinger#konto" className="btn btn-primary">
            Log ind
          </Link>
        </div>
      </div>
    </div>
  );
}
