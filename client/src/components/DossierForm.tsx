import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, type Dossier } from '../api';
import { missions, money, parseAmount } from '../format';
import { Alert, Modal } from './ui';

/** Ajout d'un dossier, ou correction de `dossier`. */
export default function DossierForm({ dossier, onClose, onSaved }: {
  dossier: Dossier | null; onClose: () => void; onSaved: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [fee, setFee] = useState(dossier ? dossier.fee.toFixed(3).replace('.', ',') : '');
  const parsed = parseAmount(fee);
  const save = useMutation({
    mutationFn: (body: object) => dossier ? api(`/dossiers/${dossier.id}`, body, 'PUT') : api('/dossiers', body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dossiers'] });
      onSaved(dossier ? 'Dossier modifié.' : 'Dossier ajouté.');
      onClose();
    },
  });
  return (
    <Modal title={dossier ? 'Modifier le dossier' : 'Ajouter un dossier'} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        if (parsed !== null) save.mutate({ ...data, fee: parsed });
      }}>
        <Alert>{save.error?.message}</Alert>
        <label className="block"><span className="label">Nom du client</span>
          <input className="input" name="client" minLength={2} maxLength={120} defaultValue={dossier?.client} autoComplete="off" autoFocus required />
        </label>
        <label className="block"><span className="label">Mission</span>
          <select className="input" name="mission" defaultValue={dossier?.mission ?? ''} required>
            <option value="" disabled>Choisir une mission</option>
            {Object.entries(missions).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="label">Date d’échéance</span>
            <input className="input" type="date" name="dueDate" min="2000-01-01" max="2100-12-31" defaultValue={dossier?.dueDate} required />
          </label>
          <div>
            <label className="label" htmlFor="fee">Honoraires (DT)</label>
            <input id="fee" className="input text-end" inputMode="decimal" placeholder="0,000" value={fee} autoComplete="off"
              onChange={(e) => setFee(e.target.value)} aria-describedby="fee-hint" aria-invalid={fee !== '' && parsed === null} required />
            <p id="fee-hint" className={`mt-1.5 text-end text-xs ${fee && parsed === null ? 'text-late' : 'text-muted'}`}>
              {fee === '' ? '3 décimales au maximum' : parsed === null ? 'Montant invalide, exemple : 350,500' : `Soit ${money(Number(parsed))}`}
            </p>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn-primary" disabled={save.isPending || (fee !== '' && parsed === null)}>
            {save.isPending ? 'Enregistrement…' : dossier ? 'Enregistrer' : 'Ajouter le dossier'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
