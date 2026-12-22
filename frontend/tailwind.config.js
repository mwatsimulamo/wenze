// Les pages internes utilisent encore les noms bleu, violet, rose… : ils pointent tous vers la palette Uhakika.
const lac = {
  50: '#F1F6F8', 100: '#E3EEF2', 200: '#CFE3EA', 300: '#A9C9D5', 400: '#7FA9B9', 500: '#47778D',
  600: '#2F5D73', 700: '#264C5F', 800: '#1D3B4A', 900: '#162D39', 950: '#0E1F28',
};
const FROIDES = ['blue', 'sky', 'cyan', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'];
const VERTES = ['green', 'emerald', 'teal'];
const partout = (noms, couleur) => Object.fromEntries(noms.map((nom) => [nom, couleur]));

// Les boutons et bandeaux en dégradé deviennent des aplats sombres.
const aplat = { ...lac, 500: '#2D3438', 600: 'rgb(var(--aplat) / <alpha-value>)', 700: 'rgb(var(--aplat) / <alpha-value>)', 800: '#16191B', 900: '#16191B', 950: '#0B0D0E' };

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // 👇 C'EST ICI QU'IL MANQUAIT L'OBJET 'colors'
      colors: {
        ...partout(FROIDES, lac),
        primary: { ...lac, DEFAULT: 'rgb(var(--primary) / <alpha-value>)' },
        secondary: '#2F5D73',
        // Marque Uhakika. « verifie » est réservé au logo et aux contrôles réussis.
        basalte: '#16191B',
        kivu: '#CFE3EA',
        brume: '#E6EAE8',
        gris: '#4B5358',
        verifie: { DEFAULT: '#0B8A4D', clair: '#35D07F', texte: '#087A43' },
      },
      // 👆 FIN DE L'OBJET 'colors'

      // Texte et bordures s'éclaircissent en mode sombre ; les fonds restent foncés sous un texte blanc.
      backgroundColor: { primary: { ...lac, DEFAULT: 'rgb(var(--primary-fond) / <alpha-value>)' } },
      gradientColorStops: {
        ...partout([...FROIDES, 'primary'], { ...aplat, DEFAULT: 'rgb(var(--aplat) / <alpha-value>)' }),
        ...partout(VERTES, { 500: '#2F5D73', 600: '#264C5F', 700: '#1D3B4A' }),
      },

      fontFamily: {
        'titre': ['"Familjen Grotesk"', '"Trebuchet MS"', 'sans-serif'],
        'texte': ['Figtree', '"Segoe UI"', 'sans-serif'],
        'sans': ['Figtree', '"Segoe UI"', 'sans-serif'],
        'display': ['Figtree', '"Segoe UI"', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out forwards',
        'fade-in-up': 'fadeInUp 0.5s ease-out forwards',
        'slide-up': 'slideUp 0.5s ease-out forwards',
        'slide-down': 'slideDown 0.3s ease-out forwards',
        'scale-in': 'scaleIn 0.3s ease-out forwards',
        'float': 'float 6s ease-in-out infinite',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
        'blob': 'blob 7s infinite',
        'fade-in': 'fadeIn 0.5s ease-out forwards',
        'slide-up': 'slideUp 0.8s ease-out forwards',
        'float': 'float 6s ease-in-out infinite',
        'bounce-slow': 'bounce 3s infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        blob: {
          '0%': { transform: 'translate(0px, 0px) scale(1)' },
          '33%': { transform: 'translate(30px, -50px) scale(1.1)' },
          '66%': { transform: 'translate(-20px, 20px) scale(0.9)' },
          '100%': { transform: 'translate(0px, 0px) scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        }
      },
      boxShadow: {
        'glow': '0 0 40px -10px rgba(22, 25, 27, 0.2)',
        'glow-lg': '0 0 60px -15px rgba(22, 25, 27, 0.25)',
        'inner-glow': 'inset 0 2px 20px 0 rgba(255, 255, 255, 0.05)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'grid-pattern': 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
      },
    },
  },
  plugins: [],
}