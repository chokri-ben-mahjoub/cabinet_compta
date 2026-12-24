import { useMutation } from '@tanstack/react-query';
import { useAuth } from '../auth';
import { Logo, ThemeButton } from '../App';
import { Alert } from '../components/ui';

export default function Connexion() {
  const { signIn } = useAuth();
  const login = useMutation({ mutationFn: signIn });
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form className="sheet w-full max-w-sm space-y-4 border-s-4 !border-s-margin p-6" onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        login.mutate({ email: String(data.get('email')), password: String(data.get('password')) });
      }}>
        <div className="flex items-center justify-between"><Logo /><ThemeButton /></div>
        <div>
          <h1 className="text-2xl font-bold">Connexion</h1>
          <p className="mt-1 text-muted">Échéancier et honoraires du cabinet.</p>
        </div>
        <Alert>{login.error?.message}</Alert>
        <label className="block"><span className="label">Adresse e-mail</span>
          <input className="input" type="email" name="email" autoComplete="username" required />
        </label>
        <label className="block"><span className="label">Mot de passe</span>
          <input className="input" type="password" name="password" autoComplete="current-password" required />
        </label>
        <button className="btn-primary w-full" disabled={login.isPending}>{login.isPending ? 'Connexion…' : 'Se connecter'}</button>
      </form>
    </main>
  );
}
