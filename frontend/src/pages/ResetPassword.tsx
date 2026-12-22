import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AuthShell, { AuthField, AuthMessage, SubmitButton } from '../components/uhakika/AuthShell';
import { AppSkeleton } from '../components/uhakika/Loading';
import { BUTTON_MAIN } from '../components/uhakika/styles';
import { supabase } from '../lib/supabase';
import { authError } from '../utils/authErrors';

const ResetPassword = () => {
  const [valid, setValid] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    // Le lien reçu par email ouvre une session. Sans elle, il a expiré.
    supabase.auth.getSession().then(({ data }) => setValid(Boolean(data.session))).catch(() => setValid(false));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') setValid(true); });
    return () => subscription.unsubscribe();
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    if (password !== again) {
      setMessage('Les deux mots de passe sont différents.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setMessage(authError(error));
    else setDone(true);
  };

  if (valid === null) return <AppSkeleton />;
  if (!valid) return <AuthShell title="Ce lien a expiré" intro="Demandez-en un nouveau, puis ouvrez-le dans l’heure."><Link to="/forgot-password" className={`${BUTTON_MAIN} w-full`}>Recevoir un nouveau lien</Link></AuthShell>;
  if (done) return <AuthShell title="Mot de passe changé" intro="Vous êtes connecté avec votre nouveau mot de passe."><Link to="/dashboard" className={`${BUTTON_MAIN} w-full`}>Ouvrir mon compte</Link></AuthShell>;

  return (
    <AuthShell title="Nouveau mot de passe">
      <AuthMessage>{message}</AuthMessage>
      <form onSubmit={save} className="grid gap-5">
        <AuthField id="nouveau" label="Nouveau mot de passe" type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} help="Au moins 6 caractères." />
        <AuthField id="encore" label="Écrivez-le encore" type="password" required minLength={6} autoComplete="new-password" value={again} onChange={(event) => setAgain(event.target.value)} />
        <SubmitButton busy={busy}>Enregistrer</SubmitButton>
      </form>
    </AuthShell>
  );
};

export default ResetPassword;
