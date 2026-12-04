import { lazy, Suspense } from 'react';
import { Layout } from './components/Layout';
import { useRouter } from './lib/router';
import { PricesPage } from './pages/PricesPage';

// Sider der ikke er forsiden indlæses først når de åbnes.
const RemindersPage = lazy(() =>
  import('./pages/RemindersPage').then((m) => ({ default: m.RemindersPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));

export function App() {
  const { path } = useRouter();
  let page;
  switch (path) {
    case '/paamindelser':
      page = <RemindersPage />;
      break;
    case '/indstillinger':
      page = <SettingsPage />;
      break;
    case '/om':
      page = <AboutPage />;
      break;
    default:
      page = <PricesPage />;
  }
  return (
    <Layout>
      <Suspense fallback={null}>{page}</Suspense>
    </Layout>
  );
}
