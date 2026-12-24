import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

async function onlineVersion(): Promise<string> {
  const response = await fetch('/version.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('Version indisponible');
  return ((await response.json()) as { version: string }).version;
}

/** Propose de recharger l'application quand une nouvelle version est en ligne. */
export default function MiseAJour() {
  const [postponed, setPostponed] = useState('');
  // Contrôle toutes les cinq minutes et au retour sur l'onglet.
  const { data: online } = useQuery({
    queryKey: ['version'], queryFn: onlineVersion, enabled: import.meta.env.PROD, refetchInterval: 300_000,
  });
  if (!online || online === __APP_VERSION__ || online === postponed) return null;
  return (
    <div role="status" className="sheet fixed inset-x-4 bottom-4 z-30 p-4 shadow-lg sm:start-auto sm:w-96">
      <p className="font-semibold">Une nouvelle version est disponible</p>
      <p className="mt-1 text-sm text-muted">Enregistrez votre saisie en cours avant de mettre à jour.</p>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => location.reload()} className="btn-primary flex-1">Mettre à jour</button>
        <button type="button" onClick={() => setPostponed(online)} className="btn-ghost">Plus tard</button>
      </div>
    </div>
  );
}
