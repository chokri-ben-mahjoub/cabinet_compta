import type { Dossier, Mission, View } from './api';

export const missions: Record<Mission, string> = {
  declaration_mensuelle: 'Déclaration mensuelle', tva: 'TVA', cnss: 'CNSS', bilan_annuel: 'Bilan annuel', paie: 'Paie',
};
export const views: Record<View, string> = {
  en_cours: 'En cours', retard: 'En retard', semaine: 'Sous 7 jours', a_percevoir: 'À percevoir',
  encaisses: 'Encaissés', termines: 'Terminés', tous: 'Tous',
};

const number = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
/** « 1 250,500 DT » */
export const money = (value: number) => `${number.format(value)} DT`;

/** Montant saisi (« 1 250,5 ») au format attendu par l'API (« 1250.5 »), ou `null` s'il n'est pas lisible. */
export function parseAmount(text: string): string | null {
  const value = text.replace(/\s/g, '').replace(',', '.');
  return /^\d{1,9}(\.\d{1,3})?$/.test(value) ? value : null;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' });
  return (day: string) => f.format(new Date(`${day}T00:00:00Z`));
};
export const shortDate = format({ day: '2-digit', month: '2-digit', year: 'numeric' });
export const monthName = format({ month: 'long', year: 'numeric' });

const days = (n: number) => `${n} jour${n > 1 ? 's' : ''}`;
export function deadline(d: Dossier): string {
  if (d.doneOn) return `Fait le ${shortDate(d.doneOn)}`;
  if (d.daysLeft < 0) return `${days(-d.daysLeft)} de retard`;
  if (d.daysLeft === 0) return 'Aujourd’hui';
  return d.daysLeft === 1 ? 'Demain' : `Dans ${days(d.daysLeft)}`;
}
