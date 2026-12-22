import { supabase } from '../lib/supabase';

const MAX_SIDE = 1280;

/** Allège une photo avant l'envoi : page plus rapide, et WhatsApp n'affiche pas les images trop lourdes dans un lien. */
export const shrinkImage = async (file: File): Promise<File> => {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d')!;
    // Le JPEG n'a pas de transparence : sans fond, elle deviendrait noire.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]*$/, '')}.jpg`, { type: 'image/jpeg' });
  } catch {
    // Format que le navigateur ne sait pas lire : on envoie la photo telle quelle.
    return file;
  }
};

/** Envoie une photo allégée et renvoie son adresse publique. */
export const uploadImage = async (original: File, folder = ''): Promise<string> => {
  const file = await shrinkImage(original);
  const path = `${folder}${crypto.randomUUID()}.${file.name.split('.').pop()}`;
  const storage = supabase.storage.from('product-images');
  const { error } = await storage.upload(path, file);
  if (error) throw error;
  return storage.getPublicUrl(path).data.publicUrl;
};
