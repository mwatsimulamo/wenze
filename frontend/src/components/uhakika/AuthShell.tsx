import { InputHTMLAttributes, ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { authError, isInAppBrowser } from '../../utils/authErrors';
import { rememberReturn } from '../../utils/returnTo';
import { Dots } from './Loading';
import Logo from './Logo';
import { BUTTON_MAIN, BUTTON_OUTLINE, TITLE } from './styles';

export const AUTH_LINK = 'inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4';

/** Ce que la personne voulait faire avant qu'on lui demande de se connecter. */
export const purposeOf = (path: string): string | null => {
  if (path.startsWith('/products/new')) return 'pour publier votre annonce';
  if (path.startsWith('/ma-boutique')) return 'pour ouvrir votre boutique';
  if (path.startsWith('/annonces/')) return 'pour écrire au vendeur';
  if (path.startsWith('/orders')) return 'pour voir vos échanges';
  return null;
};

/** Cadre commun : connexion, inscription et mot de passe. */
const AuthShell = ({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) => {
  useEffect(() => { document.title = `${title}, Uhakika`; }, [title]);
  return (
    <div className="grid min-h-screen bg-white font-texte text-[17px] leading-normal text-basalte lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="relative hidden overflow-hidden bg-basalte lg:block">
        <img src="/accueil-large.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-right" />
        <div className="absolute inset-0 bg-gradient-to-t from-basalte via-basalte/55 to-basalte/20" aria-hidden="true" />
        <div className="relative flex h-full min-h-screen flex-col justify-between p-14 text-white">
          <Link to="/" aria-label="Uhakika, accueil" className="self-start"><Logo onDark /></Link>
          <p className={`${TITLE} max-w-[13ch] text-[clamp(40px,4vw,60px)] leading-[1.03]`}>Voyez-le, vérifiez-le, puis payez.</p>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between bg-basalte px-5 py-3 text-white lg:bg-white lg:px-14 lg:py-6 lg:text-basalte">
          <Link to="/" aria-label="Uhakika, accueil" className="inline-flex min-h-[44px] items-center lg:invisible"><Logo onDark /></Link>
          <Link to="/annonces" className={AUTH_LINK}>Voir les annonces</Link>
        </header>
        <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-5 py-10">
          <h1 className={`${TITLE} text-[clamp(32px,4vw,42px)] leading-[1.05]`}>{title}</h1>
          {intro && <p className="mt-3 text-gris">{intro}</p>}
          <div className="mt-8">{children}</div>
        </main>
      </div>
    </div>
  );
};

export default AuthShell;

export const AuthField = ({ label, help, aside, id, type = 'text', ...input }: { label: string; id: string; help?: ReactNode; aside?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) => {
  const [shown, setShown] = useState(false);
  const secret = type === 'password';
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4"><label htmlFor={id} className="font-semibold">{label}</label>{aside}</div>
      <div className="relative">
        <input id={id} type={secret && shown ? 'text' : type} {...input} className={`mt-1.5 block min-h-[54px] w-full rounded-xl border-2 border-[#85817a] bg-white px-4 text-[17px] placeholder:text-gris/80 focus:border-brique focus:outline-none ${secret ? 'pr-24' : ''}`} />
        {secret && <button type="button" aria-pressed={shown} aria-label="Afficher le mot de passe" onClick={() => setShown(!shown)} className="absolute bottom-0 right-1 flex min-h-[54px] items-center px-3 text-[15px] font-semibold underline underline-offset-4">{shown ? 'Cacher' : 'Voir'}</button>}
      </div>
      {help && <p className="mt-1.5 text-[15px] text-gris">{help}</p>}
    </div>
  );
};

export const AuthMessage = ({ children }: { children: ReactNode }) =>
  children ? <div role="alert" className="mb-5 rounded-[14px] border-l-4 border-brique bg-sable p-4 font-medium">{children}</div> : null;

export const SubmitButton = ({ busy, children }: { busy: boolean; children: ReactNode }) => (
  <button type="submit" disabled={busy} className={`${BUTTON_MAIN} w-full disabled:opacity-60`}>{busy ? <><Dots /><span className="sr-only">Un instant</span></> : children}</button>
);

export const GoogleButton = ({ returnPath, onError }: { returnPath: string; onError: (message: string) => void }) => {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    rememberReturn(returnPath);
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/` } });
    if (error) {
      onError(authError(error));
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" onClick={go} disabled={busy} className={`${BUTTON_OUTLINE} w-full gap-3 disabled:opacity-60`}>
        <svg className="h-6 w-6 flex-none" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
        Continuer avec Google
      </button>
      {isInAppBrowser() && <p className="mt-2 text-[15px] text-gris">Google ne marche pas ici. Ouvrez le menu en haut, puis choisissez « Ouvrir dans le navigateur ».</p>}
      <div className="my-6 flex items-center gap-4 text-gris" aria-hidden="true"><span className="h-px flex-1 bg-[#dedbd4]" />ou par email<span className="h-px flex-1 bg-[#dedbd4]" /></div>
    </>
  );
};
