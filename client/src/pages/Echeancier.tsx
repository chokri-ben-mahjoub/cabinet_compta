import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api, type Dossier, type DossierList, type View } from '../api';
import DossierForm from '../components/DossierForm';
import DossierRow, { columns, type RowAction } from '../components/DossierRow';
import Icon from '../components/Icon';
import Resume from '../components/Resume';
import { Alert, Modal } from '../components/ui';
import { missions, money, monthName, shortDate, views } from '../format';

const PAGE = 200;
interface Notice { text: string; undo?: () => void }

const messages = {
  done: ['Dossier rouvert.', 'Dossier marqué comme fait.'],
  paid: ['Paiement annulé.', 'Honoraires marqués comme payés.'],
} as const;

export default function Echeancier() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const asked = params.get('vue') ?? '';
  const view = Object.hasOwn(views, asked) ? asked as View : 'en_cours';
  const [search, setSearch] = useState('');
  const term = useDeferredValue(search.trim());
  const [limit, setLimit] = useState(PAGE);
  const [edited, setEdited] = useState<Dossier | null | undefined>(undefined);
  const [removing, setRemoving] = useState<Dossier | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const setView = (next: View) => {
    setLimit(PAGE);
    setParams(next === 'en_cours' ? {} : { vue: next }, { replace: true });
  };
  const query = useQuery({
    queryKey: ['dossiers', 'list', view, term, limit],
    queryFn: () => api<DossierList>(`/dossiers?${new URLSearchParams({ view, search: term, limit: String(limit) })}`),
    placeholderData: keepPreviousData,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['dossiers'] });

  const mark = useMutation({
    mutationFn: ({ id, field, value }: RowAction & { id: string }) => api(`/dossiers/${id}/${field}`, { [field]: value }, 'PUT'),
    onSuccess: (_data, { id, field, value }) => {
      // La ligne peut quitter la vue affichée : on garde de quoi revenir en arrière.
      setNotice({ text: messages[field][value ? 1 : 0], undo: () => mark.mutate({ id, field, value: !value }) });
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/dossiers/${id}`, undefined, 'DELETE'),
    onSuccess: () => { setRemoving(null); setNotice({ text: 'Dossier supprimé.' }); },
    onSettled: refresh,
  });

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  // La liste arrive triée par date : les mois se suivent.
  const months = Map.groupBy(query.data?.dossiers ?? [], (d) => d.dueDate.slice(0, 7));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Échéancier</h1>
        <button type="button" className="btn-primary max-sm:w-full" onClick={() => setEdited(null)}><Icon name="plus" className="size-4" />Ajouter un dossier</button>
      </div>
      <Resume view={view} onView={setView} />

      <div className="mt-6 mb-4 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Rechercher par client ou par mission</span>
          <Icon name="search" className="absolute start-3 top-3 size-5 text-muted" />
          <input className="input !ps-10" type="search" placeholder="Client ou mission" value={search}
            onChange={(e) => { setSearch(e.target.value); setLimit(PAGE); }} />
        </label>
        <select className="input sm:!w-48" aria-label="Dossiers affichés" value={view} onChange={(e) => setView(e.target.value as View)}>
          {Object.entries(views).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>

      {(mark.error || query.error) && <div className="mb-4"><Alert>{(mark.error ?? query.error)!.message}</Alert></div>}

      {query.data && (query.data.total === 0 ? (
        <div className="sheet px-6 py-12 text-center">
          <p className="font-semibold">{term ? `Aucun dossier ne correspond à « ${term} ».` : 'Aucun dossier dans cette vue.'}</p>
          {(term || view !== 'tous') && (
            <button type="button" className="btn-ghost mt-4" onClick={() => { setSearch(''); setView('tous'); }}>Voir tous les dossiers</button>
          )}
        </div>
      ) : (
        <section className="sheet overflow-hidden" aria-label="Dossiers par date d’échéance">
          <div aria-hidden="true" className={`hidden border-b-2 border-ink/60 px-4 py-2.5 text-sm font-semibold ${columns}`}>
            <span>Échéance</span><span className="ps-4">Client</span><span>Mission</span><span className="text-end">Honoraires</span><span>Suivi</span><span />
          </div>
          {[...months].map(([month, list]) => (
            <div key={month} className="border-line not-last:border-b">
              <h2 className="border-b border-line bg-soft px-4 py-1.5 text-base font-semibold first-letter:uppercase">{monthName(`${month}-01`)}</h2>
              <ul className="divide-y divide-line">
                {list.map((d) => (
                  <DossierRow key={d.id} dossier={d} busy={mark.isPending && mark.variables.id === d.id}
                    onAction={(action) => mark.mutate({ id: d.id, ...action })}
                    onEdit={() => setEdited(d)} onDelete={() => { remove.reset(); setRemoving(d); }} />
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
      {!query.data && !query.error && <div className="sheet h-60 animate-pulse" aria-label="Chargement" />}
      {query.data && query.data.total > query.data.dossiers.length && (
        <button type="button" className="btn-ghost mt-4 w-full" onClick={() => setLimit(limit + PAGE)}>
          Afficher la suite ({query.data.dossiers.length} sur {query.data.total})
        </button>
      )}

      {edited !== undefined && <DossierForm dossier={edited} onClose={() => setEdited(undefined)} onSaved={(text) => setNotice({ text })} />}
      {removing && (
        <Modal title="Supprimer ce dossier ?" onClose={() => setRemoving(null)}>
          <Alert>{remove.error?.message}</Alert>
          <p className="mt-1"><strong>{removing.client}</strong>, {missions[removing.mission]}, échéance du {shortDate(removing.dueDate)}, {money(removing.fee)}.</p>
          <p className="mt-2 text-muted">La suppression est définitive et le montant sort des totaux.</p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-ghost" autoFocus onClick={() => setRemoving(null)}>Garder le dossier</button>
            <button type="button" className="btn-danger" disabled={remove.isPending} onClick={() => remove.mutate(removing.id)}>Supprimer</button>
          </div>
        </Modal>
      )}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-20 flex justify-center">
        {notice && (
          <div className="pointer-events-auto flex min-h-12 items-center gap-4 rounded bg-ink px-4 text-sm font-medium text-surface shadow-lg">
            {notice.text}
            {notice.undo && <button type="button" className="min-h-11 cursor-pointer font-bold underline underline-offset-4" onClick={notice.undo}>Annuler</button>}
          </div>
        )}
      </div>
    </>
  );
}
