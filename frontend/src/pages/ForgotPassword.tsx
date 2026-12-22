import { FormEvent, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthShell, { AUTH_LINK, AuthField, AuthMessage, SubmitButton } from '../components/uhakika/AuthShell';
import { supabase } from '../lib/supabase';
import { authError } from '../utils/authErrors';

const ForgotPassword = () => {
  const [email, setEmail] = useState((useLocation().state as { email?: string } | null)?.email ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (error) setMessage(authError(error));
    else setSent(true);
  };

  return sent ? (
    <AuthShell title="Ouvrez votre email" intro={<>Si un compte existe avec <strong className="break-words text-basalte">{email.trim()}</strong>, un lien vient d’arriver. Touchez-le pour choisir un nouveau mot de passe.</>}>
      <p className="text-gris">Rien reçu ? Regardez dans les courriers indésirables. Si vous utilisez Google, connectez-vous avec le bouton Google.</p>
      <Link to="/login" className={`${AUTH_LINK} mt-4`}>Retour à la connexion</Link>
    </AuthShell>
  ) : (
    <AuthShell title="Mot de passe oublié" intro="Écrivez votre email. Vous recevrez un lien pour en choisir un nouveau.">
      <AuthMessage>{message}</AuthMessage>
      <form onSubmit={send} className="grid gap-5">
        <AuthField id="email" label="Email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nom@exemple.com" />
        <SubmitButton busy={busy}>Recevoir le lien</SubmitButton>
      </form>
      <Link to="/login" className={`${AUTH_LINK} mt-4`}>Retour à la connexion</Link>
    </AuthShell>
  );
};

export default ForgotPassword;
