import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { authError } from '../../utils/authErrors';
import { AUTH_LINK, AuthField, AuthMessage, GoogleButton, SubmitButton } from './AuthShell';
import { Mark } from './Logo';
import { BUTTON_MAIN, TITLE } from './styles';

const Popup = ({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) => {
  const box = useRef<HTMLDialogElement>(null);
  // showModal garde le clavier et les lecteurs d'écran dans la fenêtre.
  useEffect(() => { if (box.current && !box.current.open) box.current.showModal(); }, []);
  return (
    <dialog ref={box} aria-labelledby="titre-admin" onCancel={(event) => event.preventDefault()} className="m-auto max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-[440px] overflow-y-auto rounded-[24px] bg-white p-6 font-texte text-[17px] leading-normal text-basalte shadow-[0_30px_80px_rgba(0,0,0,.5)] backdrop:bg-basalte/70 sm:p-8">
      <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-brique text-white"><Mark className="h-8 w-8" /></span>
      <h1 id="titre-admin" className={`${TITLE} mt-5 text-[30px] leading-tight`}>{title}</h1>
      <p className="mt-2 break-words text-gris">{intro}</p>
      <div className="mt-6">{children}</div>
      <Link to="/" className={`${AUTH_LINK} mt-3`}>Revenir au marché</Link>
    </dialog>
  );
};

/** Fenêtre de connexion de l'équipe. Le droit admin est lu dans la base, jamais dans le navigateur. */
export const AdminLogin = ({ returnPath }: { returnPath: string }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const login = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    // En cas de réussite, la page admin remplace cette fenêtre.
    if (error) {
      setMessage(authError(error));
      setBusy(false);
    }
  };
  return (
    <Popup title="Espace admin" intro="Réservé à l’équipe d’Uhakika. Connectez-vous avec votre compte admin.">
      <AuthMessage>{message}</AuthMessage>
      <GoogleButton returnPath={returnPath} onError={setMessage} />
      <form onSubmit={login} className="grid gap-5">
        <AuthField id="email-admin" label="Email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <AuthField id="mot-de-passe-admin" label="Mot de passe" type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <SubmitButton busy={busy}>Entrer</SubmitButton>
      </form>
      <Link to="/forgot-password" state={{ email }} className={`${AUTH_LINK} mt-3 mr-6`}>Mot de passe oublié</Link>
    </Popup>
  );
};

/** La personne est connectée, mais son compte n'a pas le droit admin. */
export const AdminRefused = () => {
  const { user, signOut } = useAuth();
  return (
    <Popup title="Ce compte n’est pas admin" intro={<>Vous êtes connecté avec <strong className="break-all text-basalte">{user?.email}</strong>.</>}>
      <button type="button" onClick={signOut} className={`${BUTTON_MAIN} w-full`}>Utiliser un autre compte</button>
    </Popup>
  );
};

export const AdminUnavailable = () => (
  <Popup title="Vérification impossible" intro="Votre droit admin n’a pas pu être vérifié. Regardez votre connexion internet, puis réessayez.">
    <button type="button" onClick={() => window.location.reload()} className={`${BUTTON_MAIN} w-full`}>Réessayer</button>
  </Popup>
);
