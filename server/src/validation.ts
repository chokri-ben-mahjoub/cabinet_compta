import { z } from 'zod';

export const email = z.email('Adresse e-mail invalide.').max(200);
export const newPassword = z.string()
  .min(10, 'Le mot de passe doit contenir au moins 10 caractères.')
  .refine((v) => Buffer.byteLength(v) <= 72, 'Mot de passe trop long.');
export const personName = z.string().trim().min(2, 'Nom trop court.').max(60);
export const isoDate = z.iso.date('Date invalide.')
  .refine((v) => v >= '2000-01-01' && v <= '2100-12-31', 'Date invalide.');
export const uuid = z.uuid('Identifiant invalide.');
/** Montant en dinars, en texte pour garder les millimes exacts : « 350.500 ». */
export const amount = z.string('Honoraires requis.')
  .regex(/^\d{1,9}(\.\d{1,3})?$/, 'Honoraires invalides : 3 décimales au maximum.');
