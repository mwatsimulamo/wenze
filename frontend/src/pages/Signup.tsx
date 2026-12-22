import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell, { AUTH_LINK, AuthField, AuthMessage, GoogleButton, purposeOf, SubmitButton } from '../components/uhakika/AuthShell';
import { BUTTON_MAIN } from '../components/uhakika/styles';
import { supabase } from '../lib/supabase';
import { authError } from '../utils/authErrors';
import { whatsAppNumber } from '../utils/listings';
import { useReturnPath } from '../utils/returnTo';

const Signup = () => {
  const navigate = useNavigate();
  const returnPath = useReturnPath();
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const purpose = purposeOf(returnPath);

  const signup = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    if (whatsapp.trim() && !whatsAppNumber(whatsapp)) {
      setMessage('Le numéro WhatsApp est incomplet. Exemple : 099 123 45 67.');
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim(), ...(whatsapp.trim() && { whatsapp: whatsapp.trim() }) }, emailRedirectTo: `${window.location.origin}/` },
    });
    // Sans identité, Supabase indique que l'email est déjà pris.
    if (error || data.user?.identities?.length === 0) {
      setMessage(authError(error ?? { code: 'user_exists' }));
      setBusy(false);
    } else if (data.session) navigate(returnPath, { replace: true });
    else setSent(true);
  };

  if (sent) {
    return (
      <AuthShell title="Ouvrez votre email" intro={<>Nous avons envoyé un lien à <strong className="break-words text-basalte">{email.trim()}</strong>. Touchez-le pour activer votre compte.</>}>
        <p className="text-gris">Rien reçu ? Attendez une minute, puis regardez dans les courriers indésirables.</p>
        <Link to="/login" state={{ from: returnPath, email: email.trim() }} className={`${BUTTON_MAIN} mt-6 w-full`}>J’ai activé mon compte</Link>
        <button type="button" onClick={() => { setSent(false); setBusy(false); }} className={`${AUTH_LINK} mt-3`}>Corriger mon adresse</button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Créer un compte" intro={`Gratuit${purpose ? `, ${purpose}` : ' : publiez vos produits et ouvrez votre boutique'}.`}>
      <AuthMessage>{message}</AuthMessage>
      <GoogleButton returnPath={returnPath} onError={setMessage} />
      <form onSubmit={signup} className="grid gap-5">
        <AuthField id="nom" label="Nom complet" required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Amani Bahati" />
        <AuthField id="whatsapp" label="WhatsApp (facultatif)" type="tel" autoComplete="tel" value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} placeholder="099 123 45 67" help="Il sera déjà écrit dans vos annonces." />
        <AuthField id="email" label="Email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nom@exemple.com" />
        <AuthField id="mot-de-passe" label="Mot de passe" type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} help="Au moins 6 caractères." />
        <SubmitButton busy={busy}>Créer mon compte</SubmitButton>
      </form>
      <p className="mt-6 border-t border-[#dedbd4] pt-5">Déjà un compte ? <Link to="/login" state={{ from: returnPath }} className={AUTH_LINK}>Se connecter</Link></p>
    </AuthShell>
  );
};

export default Signup;
