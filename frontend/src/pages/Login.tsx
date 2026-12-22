import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthShell, { AUTH_LINK, AuthField, AuthMessage, GoogleButton, purposeOf, SubmitButton } from '../components/uhakika/AuthShell';
import { supabase } from '../lib/supabase';
import { authError } from '../utils/authErrors';
import { takeReturn, useReturnPath } from '../utils/returnTo';

const Login = () => {
  const navigate = useNavigate();
  const returnPath = useReturnPath();
  const [email, setEmail] = useState((useLocation().state as { email?: string } | null)?.email ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);
  const purpose = purposeOf(returnPath);

  const login = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setMessage(authError(error));
      setUnconfirmed(/not.?confirmed/i.test(`${error.code} ${error.message}`));
      setBusy(false);
      return;
    }
    takeReturn();
    navigate(returnPath, { replace: true });
  };

  const resend = async () => {
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
    setUnconfirmed(false);
    setMessage(error ? authError(error) : 'Email renvoyé. Regardez aussi dans les courriers indésirables.');
  };

  return (
    <AuthShell title="Connexion" intro={purpose ? `Connectez-vous ${purpose}.` : 'Retrouvez vos annonces, votre boutique et vos échanges.'}>
      <AuthMessage>{message && <>{message}{unconfirmed && <button type="button" onClick={resend} className={`${AUTH_LINK} block`}>Renvoyer l’email</button>}</>}</AuthMessage>
      <GoogleButton returnPath={returnPath} onError={setMessage} />
      <form onSubmit={login} className="grid gap-5">
        <AuthField id="email" label="Email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nom@exemple.com" />
        <AuthField id="mot-de-passe" label="Mot de passe" type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <SubmitButton busy={busy}>Se connecter</SubmitButton>
      </form>
      <Link to="/forgot-password" state={{ email }} className={`${AUTH_LINK} mt-3`}>Mot de passe oublié</Link>
      <p className="mt-5 border-t border-[#dedbd4] pt-5">Première visite ? <Link to="/signup" state={{ from: returnPath }} className={AUTH_LINK}>Créer un compte gratuit</Link></p>
    </AuthShell>
  );
};

export default Login;
