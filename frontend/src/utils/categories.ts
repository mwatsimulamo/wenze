import {
  Briefcase, Building2, Car, Cpu, Hammer, Laptop, LucideIcon, Package, Refrigerator, Shirt, Smartphone, Sparkles, UtensilsCrossed,
} from 'lucide-react';

export interface Check {
  title: string;
  how: string;
}

export interface Category {
  id: string;
  name: string;
  icon: LucideIcon;
  checks: Check[];
}

const GENERAL_CHECKS: Check[] = [
  { title: 'Conforme aux photos', how: 'Comparez le produit avec l’annonce : modèle, couleur, état.' },
  { title: 'Complet', how: 'Regardez que toutes les pièces et les accessoires promis sont là.' },
  { title: 'En bon état', how: 'Essayez-le et cherchez les défauts cachés.' },
];

export const CATEGORIES: Category[] = [
  {
    id: 'mode', name: 'Mode', icon: Shirt,
    checks: [
      { title: 'Taille', how: 'Essayez, ou mesurez avec un vêtement qui vous va.' },
      { title: 'Coutures et fermetures', how: 'Tirez doucement sur les coutures et essayez chaque fermeture.' },
      { title: 'Taches et trous', how: 'Regardez l’intérieur et l’extérieur en pleine lumière.' },
    ],
  },
  {
    id: 'telephones', name: 'Téléphones', icon: Smartphone,
    checks: [
      { title: 'Numéro IMEI', how: 'Composez *#06# et comparez le numéro avec celui de la boîte ou de la facture.' },
      { title: 'Comptes retirés', how: 'Le vendeur déconnecte son compte Google ou iCloud devant vous.' },
      { title: 'Écran et boutons', how: 'Essayez le tactile, les caméras, le volume et le bouton d’allumage.' },
      { title: 'Batterie et charge', how: 'Branchez-le quelques minutes : la charge doit monter.' },
      { title: 'Appel et réseau', how: 'Mettez votre carte SIM et passez un vrai appel.' },
    ],
  },
  {
    id: 'electromenager', name: 'Électroménager', icon: Refrigerator,
    checks: [
      { title: 'En marche', how: 'Branchez l’appareil et laissez-le tourner quelques minutes.' },
      { title: 'Câble et prise', how: 'Le câble n’est ni coupé, ni brûlé, ni réparé avec du ruban.' },
      { title: 'Bruit et fuite', how: 'Écoutez les bruits anormaux et regardez sous l’appareil.' },
    ],
  },
  {
    id: 'ordinateurs', name: 'Ordinateurs', icon: Laptop,
    checks: [
      { title: 'Démarrage', how: 'Éteignez-le, puis rallumez-le. Il doit démarrer sans message d’erreur.' },
      { title: 'Compte retiré', how: 'Le vendeur supprime son compte et son mot de passe devant vous.' },
      { title: 'Écran et clavier', how: 'Regardez les taches sur l’écran et essayez toutes les touches.' },
      { title: 'Batterie et chargeur', how: 'Branchez-le, puis débranchez-le : il doit rester allumé.' },
    ],
  },
  {
    id: 'aliments', name: 'Aliments', icon: UtensilsCrossed,
    checks: [
      { title: 'Fraîcheur', how: 'Regardez et sentez le produit. Lisez la date s’il y en a une.' },
      { title: 'Quantité', how: 'Pesez ou comptez devant le vendeur.' },
    ],
  },
  {
    id: 'beaute', name: 'Beauté et hygiène', icon: Sparkles,
    checks: [
      { title: 'Emballage fermé', how: 'Le produit n’a jamais été ouvert.' },
      { title: 'Date', how: 'Lisez la date de péremption sur l’emballage.' },
      { title: 'Conforme aux photos', how: 'Comparez la marque et la quantité avec l’annonce.' },
    ],
  },
  {
    id: 'immobilier', name: 'Immobilier', icon: Building2,
    checks: [
      { title: 'Visite', how: 'Visitez le lieu vous-même, en journée.' },
      { title: 'Propriétaire', how: 'Vérifiez l’identité de la personne et demandez au voisinage.' },
      { title: 'Papiers', how: 'Lisez les documents et le contrat avant de donner une garantie.' },
    ],
  },
  {
    id: 'auto', name: 'Auto et moto', icon: Car,
    checks: [
      { title: 'Papiers', how: 'Le nom et le numéro de châssis correspondent aux documents.' },
      { title: 'Essai', how: 'Essayez les freins, les phares et le moteur à froid.' },
      { title: 'Mécanicien', how: 'Faites-le voir par un mécanicien que vous choisissez.' },
    ],
  },
  { id: 'bricolage', name: 'Bricolage et matériaux', icon: Hammer, checks: GENERAL_CHECKS },
  {
    id: 'services', name: 'Services', icon: Briefcase,
    checks: [
      { title: 'Travaux déjà faits', how: 'Demandez à voir un travail terminé ou à parler à un ancien client.' },
      { title: 'Prix et délai', how: 'Écrivez dans un message ce qui sera fait, le prix et la date.' },
      { title: 'Travail terminé', how: 'Vérifiez le résultat avant de payer le reste.' },
    ],
  },
  { id: 'electronique', name: 'Autre électronique', icon: Cpu, checks: GENERAL_CHECKS },
  { id: 'autres', name: 'Autres', icon: Package, checks: GENERAL_CHECKS },
];

/** Minuscules, sans accents : « Écran » devient « ecran ». */
export const normalize = (text: string): string =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const STORED_BY_ID: Record<string, string> = {
  mode: 'fashion', beaute: 'beauty', aliments: 'food', bricolage: 'diy', services: 'service', immobilier: 'real_estate', auto: 'auto',
  telephones: 'electronics', ordinateurs: 'electronics', electromenager: 'electronics', electronique: 'electronics',
};
const ID_BY_STORED: Record<string, string> = {
  fashion: 'mode', beauty: 'beaute', food: 'aliments', diy: 'bricolage', service: 'services', real_estate: 'immobilier', auto: 'auto',
};

// Mots qui révèlent la catégorie d'un titre, en français, en swahili et en mots courants de Goma.
const words = (list: string) => new RegExp(`\\b(?:${list})(?:s|x)?\\b`);
const RULES: [string, RegExp][] = [
  ['electronique', words('chargeur|cable|coque|ecouteur|casque|montre|smartwatch|watch|saa|buds|airpod|disque|souris|clavier|tablette|ipad|tab|radio|camera|appareil photo|panneau solaire|batterie|power ?bank|usb|enceinte|haut-parleur')],
  ['mode', words('chaussure|soulier|basket|sandale|babouche|viatu|kiatu|lipapa|mapapa|chemise|shati|t-?shirt|pantalon|suruali|jean|robe|jupe|veste|habit|nguo|vetement|chapeau|casquette|kofia|sac a main|lunette|ceinture|pagne|kitenge')],
  ['aliments', words('riz|mchele|haricot|maharagwe|farine|unga|pomme de terre|viazi|sucre|sukari|huile|viande|nyama|poisson|samaki|sambaza|fromage|lait|cafe|banane|ndizi|fruit|legume|mboga|oeuf')],
  ['auto', words('voiture|gari|moto|pikipiki|velo|baiskeli|toyota|vehicule|pneu|camion|bajaj')],
  ['immobilier', words('maison|nyumba|parcelle|kiwanja|appartement|chambre|studio|terrain|a louer')],
  ['beaute', words('perruque|cabelo|meche|parfum|creme|savon|sabuni|maquillage|lotion|shampo\\w*')],
  ['bricolage', words('ciment|brique|peinture|marteau|perceuse|tole|clou|planche|outil')],
  ['services', words('reparation|cours|formation|traduction|plomb\\w*|electricien|livraison|photographe|nettoyage|coiffure')],
  ['ordinateurs', words('ordinateur|laptop|macbook|pc|imac|kompyuta|chromebook|imprimante')],
  ['electromenager', words('refrigerateur|frigo|friji|congelateur|cuisiniere|jiko|rechaud|micro-?onde|machine a (?:coudr|lav|cafe)\\w*|mixeur|blender|fer a repasser|ventilateur|bouilloire|tv|televis\\w*|climatiseur')],
  ['telephones', words('iphone ?\\w*|smartphone|telephone|simu|tecno|infinix|itel|redmi|oppo|vivo|nokia|oneplus')],
];
// Une marque seule désigne souvent un téléphone, mais « Samsung TV » est un téléviseur.
const PHONE_BRAND = words('samsung|galaxy|huawei|xiaomi|pixel');

/** Devine la catégorie d'un titre. Le premier mot reconnu décide : « Chargeur iPhone » est un accessoire. */
export const guessCategory = (title: string): string | null => {
  const text = normalize(title);
  let best: { id: string; index: number } | null = null;
  for (const [id, rule] of RULES) {
    const index = text.search(rule);
    if (index >= 0 && (!best || index < best.index)) best = { id, index };
  }
  return best?.id ?? (PHONE_BRAND.test(text) ? 'telephones' : null);
};

/** Catégorie à enregistrer dans la base. « Autres » garde le nom écrit par le vendeur. */
export const storedCategory = (id: string): string => STORED_BY_ID[id] ?? 'other';

/**
 * Catégorie affichée. « Électronique » est le choix proposé d'office à la publication et une catégorie libre
 * peut contenir n'importe quoi : dans ces deux cas, le titre décide, sauf si le vendeur a choisi la catégorie exacte (« rayon »).
 */
export const categoryOf = (item: { category: string; title: string; details?: { rayon?: unknown } | null }): Category => {
  const chosen = CATEGORIES.find((category) => category.id === item.details?.rayon);
  if (chosen) return chosen;
  const id = ID_BY_STORED[item.category]
    ?? guessCategory(item.title)
    ?? (item.category === 'electronics' ? 'electronique' : 'autres');
  return CATEGORIES.find((category) => category.id === id)!;
};

/** Catégorie à ouvrir dans le formulaire de modification : un nom libre reste dans « Autres ». */
export const editableCategory = (item: { category: string; title: string; details?: { rayon?: unknown } | null }): string =>
  item.details?.rayon || ID_BY_STORED[item.category] || item.category === 'electronics' ? categoryOf(item).id : 'autres';
