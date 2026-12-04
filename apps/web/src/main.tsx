import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { RouterProvider } from './lib/router';
import { AuthProvider } from './state/auth';
import { SettingsProvider } from './state/settings';
import './styles.css';

// Registreres efter sideindlæsning, så service workerens forudindlæsning ikke forsinker første visning.
registerSW();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider>
      <AuthProvider>
        <SettingsProvider>
          <App />
        </SettingsProvider>
      </AuthProvider>
    </RouterProvider>
  </StrictMode>,
);
