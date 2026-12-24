import { useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth';
import Icon from './components/Icon';
import Compte from './pages/Compte';
import Connexion from './pages/Connexion';
import Echeancier from './pages/Echeancier';
import { applyTheme, toggleTheme } from './theme';

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 font-display text-xl font-bold">
      <img src="/icon.svg" alt="" className="size-9" />Registre
    </Link>
  );
}

export function ThemeButton() {
  const [dark, setDark] = useState(applyTheme);
  const label = dark ? 'Passer au mode clair' : 'Passer au mode sombre';
  return (
    <button type="button" onClick={() => setDark(toggleTheme())} className="btn-icon" aria-label={label} title={label}>
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}

export default function App() {
  const { user, loading, signOut } = useAuth();
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center text-muted">
        <p>Chargement…<br /><span className="text-sm">Le premier accès peut prendre une minute.</span></p>
      </div>
    );
  }
  if (!user) return <Connexion />;
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2 sm:px-6">
          <Logo />
          <div className="flex items-center">
            <ThemeButton />
            <Link to="/compte" className="btn-icon" aria-label="Mon compte" title="Mon compte"><Icon name="user" /></Link>
            <button type="button" onClick={() => void signOut()} className="btn-icon" aria-label="Se déconnecter" title="Se déconnecter"><Icon name="logout" /></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6">
        <Routes>
          <Route path="/" element={<Echeancier />} />
          <Route path="/compte" element={<Compte />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
