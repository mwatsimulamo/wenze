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
    id: 'ordinateurs', name: 'Ordinateurs', icon: Laptop,
    checks: [
      { title: 'Démarrage', how: 'Éteignez-le, puis rallumez-le. Il doit démarrer sans message d’erreur.' },
      { title: 'Compte retiré', how: 'Le vendeur supprime son compte et son mot de passe devant vous.' },
      { title: 'Écran et clavier', how: 'Regardez les taches sur l’écran et essayez toutes les touches.' },
      { title: 'Batterie et chargeur', how: 'Branchez-le, puis débranchez-le : il doit rester allumé.' },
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
  { id: 'electronique', name: 'Autre électronique', icon: Cpu, checks: GENERAL_CHECKS },
  {
    id: 'mode', name: 'Mode', icon: Shirt,
    checks: [
      { title: 'Taille', how: 'Essayez, ou mesurez avec un vêtement qui vous va.' },
      { title: 'Coutures et fermetures', how: 'Tirez doucement sur les coutures et essayez chaque fermeture.' },
      { title: 'Taches et trous', how: 'Regardez l’intérieur et l’extérieur en pleine lumière.' },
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
    id: 'aliments', name: 'Aliments', icon: UtensilsCrossed,
    checks: [
      { title: 'Fraîcheur', how: 'Regardez et sentez le produit. Lisez la date s’il y en a une.' },
      { title: 'Quantité', how: 'Pesez ou comptez devant le vendeur.' },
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
  { id: 'autres', name: 'Autres', icon: Package, checks: GENERAL_CHECKS },
];

const BY_STORED_CATEGORY: Record<string, string> = {
  fashion: 'mode', beauty: 'beaute', food: 'aliments', diy: 'bricolage', service: 'services', real_estate: 'immobilier', auto: 'auto',
};

// La base range téléphones, ordinateurs et appareils dans « electronics » : on les distingue par le titre.
const ACCESSORY = /chargeur|c[âa]ble|coque|[ée]couteur|casque|casquette|montre|watch|buds|disque|souris|\btv\b|t[ée]l[ée]vision/i;
const COMPUTER = /ordinateur|laptop|macbook|\bpc\b|\bimac\b|chromebook/i;
const APPLIANCE = /r[ée]frig[ée]rateur|frigo|cong[ée]lateur|cuisini[èe]re|micro-?ondes|machine [àa]|mixeur|blender|fer [àa] repasser|ventilateur|bouilloire|\btv\b|t[ée]l[ée]vision/i;
const PHONE =
  /iphone|samsung|galaxy|tecno|infinix|itel|redmi|xiaomi|huawei|oppo|vivo|nokia|pixel|oneplus|smartphone|t[ée]l[ée]phone|\bsimu\b/i;
const TABLET = /tablette|\bipad\b|\btab\b/i;

const categoryId = ({ category, title }: { category: string; title: string }): string => {
  if (category !== 'electronics') return BY_STORED_CATEGORY[category] ?? 'autres';
  if (APPLIANCE.test(title)) return 'electromenager';
  if (ACCESSORY.test(title)) return 'electronique';
  if (COMPUTER.test(title)) return 'ordinateurs';
  if (PHONE.test(title) && !TABLET.test(title)) return 'telephones';
  return 'electronique';
};

export const categoryOf = (item: { category: string; title: string }): Category => {
  const id = categoryId(item);
  return CATEGORIES.find((category) => category.id === id)!;
};
