export const TITLE = 'font-titre font-bold tracking-tight';
export const H2 = `${TITLE} text-[clamp(32px,3.6vw,46px)] leading-[1.05]`;
export const SECTION = 'px-5 py-16 lg:px-16 lg:py-20';
export const WRAP = 'mx-auto max-w-[1160px]';

const BUTTON =
  'inline-flex min-h-[52px] items-center justify-center rounded-xl px-7 text-center text-[17px] font-semibold transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2';
export const BUTTON_DARK = `${BUTTON} bg-basalte text-white hover:bg-[#2d3438] focus-visible:outline-basalte`;
export const BUTTON_LIGHT = `${BUTTON} bg-white text-basalte hover:bg-kivu focus-visible:outline-white`;
export const BUTTON_OUTLINE = `${BUTTON} bg-white text-basalte shadow-[inset_0_0_0_2px_#16191b] hover:bg-brume focus-visible:outline-basalte`;
export const GRID = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] sm:gap-x-6';
