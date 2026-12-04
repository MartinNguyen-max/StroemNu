import type { ReactNode } from 'react';
import { findGridCompany } from '@stroemnu/core';
import { Link, useRouter } from '../lib/router';
import { useSettings } from '../state/settings';
import { BellIcon, PinIcon, PricesIcon, SettingsIcon } from './icons';

const TABS = [
  { to: '/', label: 'Priser', icon: <PricesIcon /> },
  { to: '/paamindelser', label: 'Påmindelser', icon: <BellIcon /> },
  { to: '/indstillinger', label: 'Indstillinger', icon: <SettingsIcon /> },
];

export function Layout({ children }: { children: ReactNode }) {
  const { path } = useRouter();
  const { location } = useSettings();
  const company = location?.gridCompanyId ? findGridCompany(location.gridCompanyId) : undefined;

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="wordmark">
          Strøm<span>Nu</span>
        </Link>
        {location && (
          <Link to="/indstillinger#placering" className="chip" aria-label="Skift placering">
            <PinIcon />
            {location.postalCode}
            {company ? `, ${company.name}` : `, ${location.area}`}
          </Link>
        )}
      </header>
      <main className="main" id="indhold">
        {children}
      </main>
      <nav className="tabbar" aria-label="Hovedmenu">
        {TABS.map((t) => (
          <Link key={t.to} to={t.to} aria-current={path === t.to ? 'page' : undefined}>
            {t.icon}
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
