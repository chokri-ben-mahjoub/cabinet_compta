import type { Dossier } from '../api';
import { deadline, missions, money, shortDate } from '../format';
import Icon from './Icon';

export type RowAction = { field: 'done' | 'paid'; value: boolean };

/** Colonnes de l'échéancier sur ordinateur, partagées avec l'en-tête. */
export const columns = 'lg:grid lg:grid-cols-[9.5rem_minmax(0,1fr)_9rem_9.5rem_17.5rem_5.5rem] lg:items-center lg:gap-x-4';

/** Une ligne du registre ; une fiche empilée sur téléphone. */
export default function DossierRow({ dossier: d, busy, onAction, onEdit, onDelete }: {
  dossier: Dossier; busy: boolean; onAction: (action: RowAction) => void; onEdit: () => void; onDelete: () => void;
}) {
  const late = !d.doneOn && d.daysLeft < 0;
  const soon = !d.doneOn && d.daysLeft >= 0 && d.daysLeft <= 7;
  const label = `${d.client}, ${missions[d.mission]}`;
  const toggle = (field: RowAction['field'], active: boolean, on: string, off: string) => (
    <button type="button" disabled={busy} onClick={() => onAction({ field, value: !active })} aria-label={`${active ? off : on} : ${label}`}
      className={`btn flex-1 !px-2 ${active ? 'text-muted hover:bg-soft hover:text-ink' : 'border border-line bg-surface hover:bg-soft'}`}>
      {active && <Icon name="undo" className="size-4" />}{active ? off : on}
    </button>
  );
  return (
    <li className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-4 py-3 ${columns} ${late ? 'bg-late-soft shadow-[inset_4px_0_0_var(--color-late)]' : ''}`}>
      <div className="max-lg:order-3">
        <p className={`font-semibold ${late ? 'text-late' : ''}`}>{shortDate(d.dueDate)}</p>
        <p className={`text-sm ${late ? 'font-semibold text-late' : d.doneOn ? 'text-done' : soon ? 'font-semibold' : 'text-muted'}`}>{deadline(d)}</p>
      </div>
      <p className="font-semibold break-words max-lg:order-1 lg:border-s-2 lg:border-margin lg:ps-4">{d.client}</p>
      <p className="text-sm text-muted max-lg:order-4 max-lg:self-end max-lg:text-end">{missions[d.mission]}</p>
      <div className="text-end max-lg:order-2">
        <p className="font-semibold whitespace-nowrap">{money(d.fee)}</p>
        {d.paidOn && <p className="text-sm text-done">Payé le {shortDate(d.paidOn)}</p>}
      </div>
      <div className="flex gap-2 max-lg:order-5 max-lg:col-span-2 max-lg:mt-2 lg:contents">
        <div className="flex min-w-0 flex-1 gap-2">
          {toggle('done', !!d.doneOn, 'Marquer fait', 'Rouvrir')}
          {toggle('paid', !!d.paidOn, 'Marquer payé', 'Non payé')}
        </div>
        <div className="flex justify-end">
          <button type="button" className="btn-icon" onClick={onEdit} aria-label={`Modifier : ${label}`} title="Modifier"><Icon name="edit" /></button>
          <button type="button" className="btn-icon hover:!text-late" onClick={onDelete} aria-label={`Supprimer : ${label}`} title="Supprimer"><Icon name="trash" /></button>
        </div>
      </div>
    </li>
  );
}
