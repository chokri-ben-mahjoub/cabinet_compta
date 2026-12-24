import { useQuery } from '@tanstack/react-query';
import { api, type Summary, type View } from '../api';
import { money } from '../format';
import { Alert } from './ui';

/** Les quatre totaux du cabinet ; chacun ouvre la vue correspondante. */
export default function Resume({ view, onView }: { view: View; onView: (view: View) => void }) {
  const { data, error } = useQuery({ queryKey: ['dossiers', 'summary'], queryFn: () => api<Summary>('/dossiers/summary') });
  if (error && !data) return <Alert>{error.message}</Alert>;
  const cells: { view: View; label: string; value: string; note: string; alert?: boolean; total?: boolean }[] = [
    { view: 'retard', label: 'En retard', value: String(data?.late ?? '–'), note: 'échéance dépassée', alert: !!data?.late },
    { view: 'semaine', label: 'À traiter sous 7 jours', value: String(data?.soon ?? '–'), note: 'aujourd’hui compris' },
    { view: 'a_percevoir', label: 'Honoraires à percevoir', value: data ? money(data.due) : '–', note: data ? `dont ${money(data.dueDone)} de travail fait` : '', total: true },
    { view: 'encaisses', label: 'Honoraires encaissés', value: data ? money(data.paid) : '–', note: 'depuis l’ouverture du registre', total: true },
  ];
  return (
    <div className="sheet grid grid-cols-2 gap-px overflow-hidden !bg-line lg:grid-cols-[1fr_1fr_1.4fr_1.4fr]">
      {cells.map((c) => (
        <button key={c.view} type="button" aria-pressed={view === c.view} onClick={() => onView(view === c.view ? 'en_cours' : c.view)}
          className={`flex cursor-pointer flex-col p-3.5 text-start -outline-offset-2 sm:p-5 ${view === c.view ? 'bg-soft' : 'bg-surface hover:bg-soft'}`}>
          <span className="text-sm font-medium text-muted">{c.label}</span>
          <span className={`mt-auto pt-2 text-[clamp(1.15rem,5vw,1.5rem)] leading-tight font-bold sm:text-2xl ${c.total ? 'total' : ''} ${c.alert ? 'text-late' : ''}`}>{c.value}</span>
          <span className="mt-2 text-xs text-muted">{c.note}</span>
        </button>
      ))}
    </div>
  );
}
