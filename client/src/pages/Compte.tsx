import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useAuth } from '../auth';
import Icon from '../components/Icon';
import { Alert } from '../components/ui';

export default function Compte() {
  const { user, changePassword } = useAuth();
  const change = useMutation({ mutationFn: changePassword });
  return (
    <div className="mx-auto max-w-md">
      <Link to="/" className="btn -ms-4 text-brand"><Icon name="left" className="size-4" />Échéancier</Link>
      <h1 className="mt-2 text-3xl font-bold">Mon compte</h1>
      <p className="mt-1 mb-6 text-muted">{user!.name}, {user!.email}</p>
      <form className="sheet space-y-4 p-5" onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        change.mutate(
          { currentPassword: String(data.get('current')), newPassword: String(data.get('next')) },
          { onSuccess: () => form.reset() },
        );
      }}>
        <Alert>{change.error?.message}</Alert>
        <Alert tone="good">{change.isSuccess && 'Mot de passe modifié.'}</Alert>
        <label className="block"><span className="label">Mot de passe actuel</span>
          <input className="input" type="password" name="current" autoComplete="current-password" required />
        </label>
        <label className="block"><span className="label">Nouveau mot de passe (10 caractères minimum)</span>
          <input className="input" type="password" name="next" autoComplete="new-password" minLength={10} required />
        </label>
        <button className="btn-primary w-full" disabled={change.isPending}>Changer le mot de passe</button>
      </form>
    </div>
  );
}
