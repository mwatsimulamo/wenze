import { Listing, listingPrice } from './listings';

export const listingUrl = (listing: Listing): string => `${window.location.origin}/annonces/${listing.id}`;
export const listingMessage = (listing: Listing): string => `${listing.title}, ${listingPrice(listing)}\n${listingUrl(listing)}`;
export const whatsAppShareUrl = (text: string): string => `https://wa.me/?text=${encodeURIComponent(text)}`;

const WIDTH = 1080;
const HEIGHT = 1920;
const MARGIN = 80;

const loadPhoto = async (url: string | null): Promise<ImageBitmap | null> => {
  if (!url) return null;
  try {
    const response = await fetch(url);
    return response.ok ? await createImageBitmap(await response.blob()) : null;
  } catch {
    return null;
  }
};

/** Coupe un texte en lignes qui tiennent dans la largeur ; la dernière finit par « … » s'il en reste. */
const wrap = (context: CanvasRenderingContext2D, text: string, width: number, max: number): string[] => {
  const lines: string[] = [];
  let line = '';
  const fits = (value: string) => context.measureText(value).width <= width;
  for (const word of text.trim().split(/\s+/)) {
    if (line && !fits(`${line} ${word}`)) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  lines.push(line);
  return lines.slice(0, max).map((value, i) => {
    let cut = value;
    const more = i === max - 1 && lines.length > max;
    while (cut.length > 1 && !fits(more || cut !== value ? `${cut}…` : cut)) cut = cut.slice(0, -1);
    return more || cut !== value ? `${cut.trimEnd()}…` : cut;
  });
};

/** Image verticale pour un statut WhatsApp : photo, titre, prix et endroit. */
export const statusImage = async (listing: Listing, place: string | null): Promise<File> => {
  const [photo] = await Promise.all([
    loadPhoto(listing.image_url),
    document.fonts.load('800 80px "Ubuntu Sans"'),
    document.fonts.load('500 44px "Ubuntu Sans"'),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d')!;
  const font = (weight: number, size: number) => { context.font = `${weight} ${size}px "Ubuntu Sans", "Segoe UI", sans-serif`; };
  const mark = (x: number, y: number, size: number) => {
    context.save();
    context.translate(x, y);
    context.scale(size / 64, size / 64);
    context.strokeStyle = '#fff';
    context.lineWidth = 11;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.stroke(new Path2D('M14 25V35C14 46 20 52 28 52C37 52 42 46 45 37L54 11'));
    context.restore();
  };

  context.fillStyle = '#0a0a0a';
  context.fillRect(0, 0, WIDTH, HEIGHT);

  // WhatsApp couvre le haut et le bas d'un statut : rien d'important n'y est placé.
  const side = WIDTH - MARGIN * 2;
  const top = 330;
  context.fillStyle = '#c2410c';
  context.beginPath();
  context.roundRect(MARGIN, 200, 84, 84, 25);
  context.fill();
  mark(MARGIN + 12, 212, 60);
  context.fillStyle = '#fff';
  font(800, 60);
  context.fillText('Uhakika', MARGIN + 108, 263);

  context.save();
  context.beginPath();
  context.roundRect(MARGIN, top, side, side, 48);
  context.clip();
  context.fillStyle = '#c2410c';
  context.fillRect(MARGIN, top, side, side);
  if (photo) {
    const scale = Math.max(side / photo.width, side / photo.height);
    context.drawImage(photo, MARGIN + (side - photo.width * scale) / 2, top + (side - photo.height * scale) / 2, photo.width * scale, photo.height * scale);
  } else {
    mark(MARGIN + 190, top + 160, 600);
  }
  context.restore();

  let y = top + side + 100;
  font(800, 72);
  for (const line of wrap(context, listing.title, side, 2)) {
    context.fillText(line, MARGIN, y);
    y += 80;
  }
  font(800, 88);
  context.fillStyle = '#ff9a66';
  context.fillText(wrap(context, listingPrice(listing), side, 1)[0], MARGIN, y + 24);
  context.fillStyle = '#fff';
  font(500, 44);
  if (place) context.fillText(wrap(context, place, side, 1)[0], MARGIN, y + 108);
  context.fillStyle = '#c9c5bc';
  context.fillText('Voyez-le, vérifiez-le, puis payez.', MARGIN, y + (place ? 172 : 108));

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
  if (!blob) throw new Error('Image impossible à créer');
  return new File([blob], 'uhakika-statut.jpg', { type: 'image/jpeg' });
};
