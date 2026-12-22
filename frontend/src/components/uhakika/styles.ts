export const TITLE = 'font-titre font-bold tracking-tight';
export const H2 = `${TITLE} text-[clamp(28px,3vw,40px)] leading-[1.05]`;
export const SECTION = 'px-5 py-12 lg:px-16 lg:py-16';
export const WRAP = 'mx-auto max-w-[1240px]';

const BUTTON =
  'inline-flex min-h-[52px] items-center justify-center rounded-xl px-7 text-center text-[17px] font-semibold transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2';
export const BUTTON_MAIN = `${BUTTON} bg-brique text-white hover:bg-[#a33608] focus-visible:outline-basalte dark:focus-visible:outline-white`;
export const BUTTON_LIGHT = `${BUTTON} bg-white text-basalte hover:bg-sable focus-visible:outline-white`;
export const BUTTON_OUTLINE = `${BUTTON} bg-white text-basalte shadow-[inset_0_0_0_2px_#0a0a0a] hover:bg-galet focus-visible:outline-basalte`;
export const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(250px,1fr))] sm:gap-5';
