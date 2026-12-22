import { categoryOf } from './categories';

/** Réponses aux questions d'une catégorie. « rayon » est la catégorie exacte choisie par le vendeur. */
export type Details = Record<string, string | string[]>;

export interface Field {
  id: string;
  label: string;
  /** Le même libellé, pour l'acheteur. */
  shown?: string;
  /** Choix unique, plusieurs choix, texte libre, nombre ou date. */
  kind: 'choice' | 'many' | 'text' | 'number' | 'date';
  options?: string[];
  unit?: string;
  placeholder?: string;
  help?: string;
  required?: boolean;
  /** Rangé sous « Plus de précisions ». */
  more?: boolean;
  /** L'acheteur peut filtrer les annonces avec cette réponse. */
  filter?: boolean;
  /** Question posée seulement si une autre réponse convient. */
  when?: { field: string; is: string[] };
}

export interface CategoryForm {
  title: string;
  about: string;
  photo: string;
  /** Neuf ou occasion a un sens pour cette catégorie. */
  condition: boolean;
  fields: Field[];
}

const WARRANTY: Field = { id: 'garantie', label: 'Garantie du vendeur', kind: 'choice', options: ['Aucune', '1 semaine', '1 mois', '3 mois', '1 an'], more: true };
const DEFECTS: Field = { id: 'defauts', label: 'Défauts à signaler', kind: 'text', placeholder: 'Rayure au dos, touche qui colle', help: 'Dites-le maintenant : l’acheteur le verra au contrôle.', more: true };
const COLOR: Field = { id: 'couleur', label: 'Couleur', kind: 'text', placeholder: 'Noir, bleu, wax rouge', more: true };
const MIN_ORDER: Field = { id: 'minimum', label: 'Commande minimale', kind: 'text', placeholder: '5 kg, 1 carton', more: true };

const PHONES = ['Samsung', 'Apple', 'Tecno', 'Infinix', 'Itel', 'Xiaomi', 'Oppo', 'Vivo', 'Huawei', 'Nokia', 'Google'];
const STORAGE = ['16 Go', '32 Go', '64 Go', '128 Go', '256 Go', '512 Go', '1 To'];

export const FORMS: Record<string, CategoryForm> = {
  mode: {
    title: 'Chemise en wax, baskets Nike Air', about: 'Matière, style, occasion de le porter', photo: 'Posez l’article à plat ou portez-le, en pleine lumière.', condition: true,
    fields: [
      { id: 'type', label: 'Quel article ?', shown: 'Type', kind: 'choice', options: ['Vêtement', 'Chaussures', 'Sac', 'Pagne ou tissu', 'Montre ou bijou', 'Autre accessoire'], required: true, filter: true },
      { id: 'pour', label: 'Pour qui ?', shown: 'Pour', kind: 'choice', options: ['Femme', 'Homme', 'Mixte', 'Fille', 'Garçon', 'Bébé'], required: true, filter: true },
      { id: 'taille', label: 'Tailles', kind: 'text', placeholder: 'M, L, XL ou 8 ans', required: true, when: { field: 'type', is: ['Vêtement'] } },
      { id: 'pointure', label: 'Pointures', kind: 'text', placeholder: '40, 41, 42', required: true, when: { field: 'type', is: ['Chaussures'] } },
      { id: 'longueur', label: 'Longueur', kind: 'choice', options: ['2 yards', '3 yards', '6 yards', '12 yards', 'Au mètre'], when: { field: 'type', is: ['Pagne ou tissu'] } },
      { id: 'marque', label: 'Marque', kind: 'text', placeholder: 'Nike, Zara, Vlisco', help: 'Une copie ? Écrivez-le : l’acheteur vérifiera.', more: true },
      COLOR,
      { id: 'matiere', label: 'Matière', kind: 'text', placeholder: 'Coton, cuir, jean', more: true },
    ],
  },
  telephones: {
    title: 'Samsung Galaxy A14, 128 Go', about: 'Depuis quand vous l’avez, réparations déjà faites', photo: 'Montrez l’écran allumé. Cachez vos photos et vos messages.', condition: true,
    fields: [
      { id: 'marque', label: 'Marque', kind: 'text', options: PHONES, placeholder: 'Samsung', required: true, filter: true },
      { id: 'modele', label: 'Modèle', kind: 'text', placeholder: 'Galaxy A14', required: true },
      { id: 'stockage', label: 'Stockage', kind: 'choice', options: STORAGE, required: true, filter: true },
      { id: 'ram', label: 'Mémoire RAM', kind: 'choice', options: ['2 Go', '3 Go', '4 Go', '6 Go', '8 Go', '12 Go', '16 Go'] },
      { id: 'sim', label: 'Carte SIM', kind: 'choice', options: ['1 SIM', '2 SIM', 'eSIM seulement'] },
      { id: 'compte', label: 'Compte Google ou iCloud', kind: 'choice', options: ['Déjà retiré', 'Retiré devant l’acheteur'], help: 'Un téléphone bloqué par un compte ne peut pas être vendu.' },
      { id: 'avec', label: 'Vendu avec', kind: 'many', options: ['Boîte', 'Chargeur', 'Facture', 'Écouteurs', 'Coque'] },
      { id: 'reseau', label: 'Réseau', kind: 'choice', options: ['3G', '4G', '5G'], more: true },
      { id: 'operateurs', label: 'Opérateurs', kind: 'choice', options: ['Tous les réseaux', 'Bloqué sur un réseau'], more: true },
      { id: 'batterie', label: 'État de la batterie', kind: 'number', unit: '%', placeholder: '87', help: 'Sur iPhone : Réglages, puis Batterie.', more: true },
      COLOR, DEFECTS, WARRANTY,
    ],
  },
  ordinateurs: {
    title: 'HP EliteBook 840, 16 Go', about: 'Usage conseillé, logiciels installés, réparations', photo: 'Montrez l’écran allumé et le clavier.', condition: true,
    fields: [
      { id: 'type', label: 'Quel appareil ?', shown: 'Type', kind: 'choice', options: ['Portable', 'Bureau', 'Tout-en-un', 'Imprimante', 'Écran'], required: true, filter: true },
      { id: 'marque', label: 'Marque', kind: 'text', options: ['HP', 'Dell', 'Lenovo', 'Apple', 'Asus', 'Acer', 'Toshiba', 'Canon', 'Epson'], placeholder: 'HP', required: true, filter: true },
      { id: 'modele', label: 'Modèle', kind: 'text', placeholder: 'EliteBook 840 G5' },
      { id: 'processeur', label: 'Processeur', kind: 'text', options: ['Intel Core i3', 'Intel Core i5', 'Intel Core i7', 'Intel Celeron', 'AMD Ryzen 5', 'Apple M1', 'Apple M2'], placeholder: 'Intel Core i5', when: { field: 'type', is: ['Portable', 'Bureau', 'Tout-en-un'] } },
      { id: 'ram', label: 'Mémoire RAM', kind: 'choice', options: ['4 Go', '8 Go', '16 Go', '32 Go'], when: { field: 'type', is: ['Portable', 'Bureau', 'Tout-en-un'] } },
      { id: 'stockage', label: 'Disque', kind: 'choice', options: ['128 Go', '256 Go', '512 Go', '1 To', '2 To'], when: { field: 'type', is: ['Portable', 'Bureau', 'Tout-en-un'] } },
      { id: 'disque', label: 'Type de disque', kind: 'choice', options: ['SSD, rapide', 'HDD, classique'], when: { field: 'type', is: ['Portable', 'Bureau', 'Tout-en-un'] }, more: true },
      { id: 'autonomie', label: 'Batterie', kind: 'choice', options: ['Moins de 1 h', '1 à 3 h', 'Plus de 3 h', 'À remplacer'], when: { field: 'type', is: ['Portable'] } },
      { id: 'avec', label: 'Vendu avec', kind: 'many', options: ['Chargeur', 'Sac', 'Souris', 'Facture'] },
      { id: 'ecran', label: 'Taille de l’écran', kind: 'number', unit: 'pouces', placeholder: '14', when: { field: 'type', is: ['Portable', 'Tout-en-un', 'Écran'] }, more: true },
      { id: 'clavier', label: 'Clavier', kind: 'choice', options: ['AZERTY', 'QWERTY'], when: { field: 'type', is: ['Portable', 'Tout-en-un'] }, more: true },
      DEFECTS, WARRANTY,
    ],
  },
  electromenager: {
    title: 'Réfrigérateur LG, 2 portes', about: 'Depuis quand vous l’avez, pourquoi vous le vendez', photo: 'Montrez l’appareil en marche, puis l’étiquette au dos.', condition: true,
    fields: [
      { id: 'type', label: 'Quel appareil ?', shown: 'Type', kind: 'choice', options: ['Réfrigérateur', 'Congélateur', 'Cuisinière ou réchaud', 'Télévision', 'Machine à laver', 'Fer à repasser', 'Ventilateur', 'Mixeur', 'Autre'], required: true, filter: true },
      { id: 'marque', label: 'Marque', kind: 'text', options: ['LG', 'Samsung', 'Hisense', 'Haier', 'Westpoint', 'Philips', 'Moulinex', 'TCL', 'Sharp'], placeholder: 'LG', filter: true },
      { id: 'energie', label: 'Marche avec', kind: 'choice', options: ['Courant 220 V', 'Gaz', 'Solaire', 'Courant et gaz', 'Charbon ou bois'], required: true },
      { id: 'puissance', label: 'Puissance', kind: 'number', unit: 'watts', placeholder: '150', help: 'Écrite sur l’étiquette au dos. Utile avec un panneau solaire ou un groupe.' },
      { id: 'capacite', label: 'Taille ou capacité', kind: 'text', placeholder: '250 litres, 43 pouces, 4 feux' },
      { id: 'essai', label: 'Peut-on l’essayer branché ?', shown: 'Essai branché', kind: 'choice', options: ['Oui, sur place', 'Non'] },
      DEFECTS, WARRANTY,
    ],
  },
  electronique: {
    title: 'Écouteurs sans fil, power bank 20 000 mAh', about: 'Ce qu’il fait, avec quoi il marche', photo: 'Montrez l’appareil et ses accessoires.', condition: true,
    fields: [
      { id: 'type', label: 'Quel appareil ?', shown: 'Type', kind: 'choice', options: ['Écouteurs ou casque', 'Enceinte ou radio', 'Chargeur ou câble', 'Power bank', 'Montre connectée', 'Tablette', 'Panneau ou lampe solaire', 'Caméra', 'Autre'], required: true, filter: true },
      { id: 'marque', label: 'Marque', kind: 'text', options: ['Oraimo', 'JBL', 'Samsung', 'Apple', 'Xiaomi', 'Sony', 'Anker'], placeholder: 'Oraimo', filter: true },
      { id: 'modele', label: 'Modèle ou capacité', kind: 'text', placeholder: '20 000 mAh, 100 W' },
      { id: 'compatible', label: 'Marche avec', kind: 'text', placeholder: 'Android, iPhone, USB-C' },
      { id: 'avec', label: 'Vendu avec', kind: 'many', options: ['Boîte', 'Chargeur', 'Facture'], more: true },
      DEFECTS, WARRANTY,
    ],
  },
  aliments: {
    title: 'Haricots de Masisi, fromage de Goma', about: 'Qualité, façon de préparer ou de conserver', photo: 'Montrez le produit de près, en lumière du jour.', condition: false,
    fields: [
      { id: 'unite', label: 'Le prix est pour', kind: 'choice', options: ['kg', 'sac', 'litre', 'bidon', 'carton', 'bassin', 'pièce', 'botte', 'plat'], required: true },
      { id: 'poids', label: 'Poids ou contenance', kind: 'text', placeholder: '25 kg, 20 litres', required: true, when: { field: 'unite', is: ['sac', 'bidon', 'carton', 'bassin'] } },
      { id: 'type', label: 'Quel produit ?', shown: 'Type', kind: 'choice', options: ['Céréales et farines', 'Légumes et fruits', 'Viande et poisson', 'Lait, fromage, œufs', 'Huile et épices', 'Boissons', 'Plats préparés', 'Autre'], required: true, filter: true },
      { id: 'etat', label: 'État', kind: 'choice', options: ['Frais', 'Sec', 'Fumé ou salé', 'Congelé', 'En conserve'] },
      { id: 'origine', label: 'D’où vient-il ?', shown: 'Origine', kind: 'text', placeholder: 'Masisi, Rutshuru, Minova' },
      { id: 'consommer', label: 'À consommer avant', kind: 'date', help: 'Copiez la date de l’emballage, s’il y en a une.' },
      MIN_ORDER,
    ],
  },
  beaute: {
    title: 'Parfum Lattafa 100 ml, perruque lisse', about: 'Pour quel type de peau ou de cheveux, comment l’utiliser', photo: 'Montrez l’emballage fermé et la date.', condition: false,
    fields: [
      { id: 'type', label: 'Quel produit ?', shown: 'Type', kind: 'choice', options: ['Soin de la peau', 'Cheveux', 'Perruque ou mèches', 'Parfum', 'Maquillage', 'Hygiène', 'Autre'], required: true, filter: true },
      { id: 'marque', label: 'Marque', kind: 'text', placeholder: 'Nivea, Lattafa, Darling' },
      { id: 'contenance', label: 'Contenance', kind: 'text', placeholder: '100 ml, 250 g', when: { field: 'type', is: ['Soin de la peau', 'Cheveux', 'Parfum', 'Maquillage', 'Hygiène', 'Autre'] } },
      { id: 'longueur', label: 'Longueur', kind: 'number', unit: 'pouces', placeholder: '18', when: { field: 'type', is: ['Perruque ou mèches'] } },
      { id: 'cheveux', label: 'Matière', kind: 'choice', options: ['Naturelle', 'Synthétique', 'Mélange'], when: { field: 'type', is: ['Perruque ou mèches'] } },
      { id: 'emballage', label: 'Emballage', kind: 'choice', options: ['Fermé', 'Ouvert', 'Sans emballage'], required: true },
      { id: 'peremption', label: 'Date de péremption', kind: 'date', when: { field: 'type', is: ['Soin de la peau', 'Cheveux', 'Parfum', 'Maquillage', 'Hygiène', 'Autre'] } },
      { ...COLOR, label: 'Couleur ou teinte' },
    ],
  },
  immobilier: {
    title: 'Maison 3 chambres à Himbi', about: 'Accès, voisinage, travaux récents, date libre', photo: 'Montrez la façade ou la pièce principale, en journée.', condition: false,
    fields: [
      { id: 'offre', label: 'Vous proposez', shown: 'Offre', kind: 'choice', options: ['À louer', 'À vendre'], required: true, filter: true },
      { id: 'type', label: 'Quel bien ?', shown: 'Type', kind: 'choice', options: ['Maison', 'Appartement', 'Chambre', 'Parcelle', 'Boutique ou bureau', 'Dépôt'], required: true, filter: true },
      { id: 'unite', label: 'Le loyer est pour', kind: 'choice', options: ['mois', 'jour', 'an'], required: true, when: { field: 'offre', is: ['À louer'] } },
      { id: 'quartier', label: 'Quartier', kind: 'text', options: ['Himbi', 'Katindo', 'Les Volcans', 'Mapendo', 'Mikeno', 'Birere', 'Murara', 'Kahembe', 'Majengo', 'Virunga', 'Katoyi', 'Kasika', 'Mabanga Nord', 'Mabanga Sud', 'Ndosho', 'Mugunga', 'Lac Vert', 'Bujovu', 'Kyeshero'], placeholder: 'Himbi', required: true, filter: true, help: 'Le quartier suffit. Donnez l’adresse exacte pour la visite.' },
      { id: 'chambres', label: 'Chambres', kind: 'number', placeholder: '3', when: { field: 'type', is: ['Maison', 'Appartement'] } },
      { id: 'douches', label: 'Douches', kind: 'number', placeholder: '1', when: { field: 'type', is: ['Maison', 'Appartement'] } },
      { id: 'surface', label: 'Dimensions', kind: 'text', placeholder: '20 m sur 25 m, 60 m²' },
      { id: 'garantie_loyer', label: 'Garantie demandée', kind: 'number', unit: 'mois', placeholder: '3', when: { field: 'offre', is: ['À louer'] } },
      { id: 'papiers', label: 'Document disponible', kind: 'choice', options: ['Certificat d’enregistrement', 'Contrat de concession', 'Fiche parcellaire', 'Acte de vente', 'En cours'], when: { field: 'offre', is: ['À vendre'] }, help: 'L’acheteur doit le faire vérifier avant de payer.' },
      { id: 'eau', label: 'Eau', kind: 'choice', options: ['Robinet', 'Citerne', 'Borne proche', 'Non'], when: { field: 'type', is: ['Maison', 'Appartement', 'Chambre', 'Boutique ou bureau', 'Dépôt'] } },
      { id: 'electricite', label: 'Électricité', kind: 'choice', options: ['Compteur personnel', 'Compteur partagé', 'Solaire', 'Non'], when: { field: 'type', is: ['Maison', 'Appartement', 'Chambre', 'Boutique ou bureau', 'Dépôt'] } },
      { id: 'plus', label: 'Aussi', shown: 'Équipements', kind: 'many', options: ['Clôture', 'Parking', 'Gardien', 'Cuisine intérieure', 'Meublé'], more: true },
      { id: 'libre', label: 'Libre à partir du', shown: 'Libre le', kind: 'date', more: true },
    ],
  },
  auto: {
    title: 'Toyota RAV4 2010, moto TVS', about: 'Entretien, réparations, raison de la vente', photo: 'Montrez le véhicule entier. Vous pouvez cacher la plaque.', condition: true,
    fields: [
      { id: 'type', label: 'Quel véhicule ?', shown: 'Type', kind: 'choice', options: ['Voiture', 'Moto', 'Camion ou bus', 'Vélo', 'Pièce ou pneu'], required: true, filter: true },
      { id: 'marque', label: 'Marque', kind: 'text', options: ['Toyota', 'Nissan', 'Mercedes', 'Mitsubishi', 'Hyundai', 'Honda', 'Suzuki', 'TVS', 'Bajaj', 'Haojue', 'Yamaha'], placeholder: 'Toyota', required: true, filter: true },
      { id: 'modele', label: 'Modèle', kind: 'text', placeholder: 'RAV4' },
      { id: 'annee', label: 'Année', kind: 'number', placeholder: '2010', when: { field: 'type', is: ['Voiture', 'Moto', 'Camion ou bus'] } },
      { id: 'km', label: 'Kilométrage', kind: 'number', unit: 'km', placeholder: '120000', when: { field: 'type', is: ['Voiture', 'Moto', 'Camion ou bus'] } },
      { id: 'carburant', label: 'Carburant', kind: 'choice', options: ['Essence', 'Diesel', 'Hybride', 'Électrique'], when: { field: 'type', is: ['Voiture', 'Moto', 'Camion ou bus'] } },
      { id: 'boite', label: 'Boîte de vitesses', kind: 'choice', options: ['Manuelle', 'Automatique'], when: { field: 'type', is: ['Voiture', 'Camion ou bus'] } },
      { id: 'volant', label: 'Volant', kind: 'choice', options: ['À gauche', 'À droite'], when: { field: 'type', is: ['Voiture', 'Camion ou bus'] } },
      { id: 'papiers', label: 'Papiers disponibles', kind: 'many', options: ['Carte rose', 'Plaque', 'Dédouanement', 'Assurance', 'Contrôle technique'], when: { field: 'type', is: ['Voiture', 'Moto', 'Camion ou bus'] } },
      { id: 'compatible', label: 'Va sur', shown: 'Compatible avec', kind: 'text', placeholder: 'Toyota RAV4 de 2006 à 2012', required: true, when: { field: 'type', is: ['Pièce ou pneu'] } },
      DEFECTS,
    ],
  },
  bricolage: {
    title: 'Ciment 50 kg, tôles ondulées', about: 'Usage, qualité, quantité disponible', photo: 'Montrez le produit et son étiquette.', condition: true,
    fields: [
      { id: 'type', label: 'Quel produit ?', shown: 'Type', kind: 'choice', options: ['Ciment et sable', 'Fer et tôles', 'Bois', 'Peinture', 'Plomberie', 'Électricité', 'Outils', 'Portes et fenêtres', 'Autre'], required: true, filter: true },
      { id: 'unite', label: 'Le prix est pour', kind: 'choice', options: ['pièce', 'sac', 'mètre', 'm²', 'kg', 'litre', 'carton', 'camion'], required: true },
      { id: 'dimension', label: 'Dimensions ou format', kind: 'text', placeholder: '50 kg, 3 m, calibre 28' },
      { id: 'marque', label: 'Marque', kind: 'text', placeholder: 'Bosch, Cimerwa' },
      MIN_ORDER,
    ],
  },
  services: {
    title: 'Réparation de téléphones, cours d’anglais', about: 'Ce qui est compris, travaux déjà faits', photo: 'Montrez un travail terminé.', condition: false,
    fields: [
      { id: 'type', label: 'Quel service ?', shown: 'Service', kind: 'choice', options: ['Réparation', 'Bâtiment', 'Cours', 'Transport', 'Beauté et coiffure', 'Couture', 'Informatique', 'Photo et événements', 'Ménage', 'Autre'], required: true, filter: true },
      { id: 'unite', label: 'Le tarif est pour', kind: 'choice', options: ['travail', 'heure', 'jour', 'mois', 'personne'], required: true },
      { id: 'lieu', label: 'Où travaillez-vous ?', shown: 'Lieu de travail', kind: 'choice', options: ['Chez le client', 'À mon atelier', 'Les deux', 'À distance'], required: true },
      { id: 'zone', label: 'Quartiers desservis', kind: 'text', placeholder: 'Himbi, Katindo, toute la ville', when: { field: 'lieu', is: ['Chez le client', 'Les deux'] } },
      { id: 'delai', label: 'Délai habituel', kind: 'text', placeholder: '1 heure, 2 jours' },
      { id: 'horaires', label: 'Jours et heures', kind: 'text', placeholder: 'Lundi à samedi, 8 h à 17 h' },
      { id: 'experience', label: 'Expérience', kind: 'number', unit: 'ans', placeholder: '5', more: true },
      { id: 'langues', label: 'Langues', kind: 'many', options: ['Français', 'Swahili', 'Anglais', 'Lingala', 'Kinyarwanda'], more: true },
    ],
  },
  autres: {
    title: 'Livre, jouet, ballon, table', about: 'À quoi il sert, son état, ses dimensions', photo: 'Montrez le produit entier, en pleine lumière.', condition: true,
    fields: [
      { id: 'nature', label: 'Quel genre de produit ?', shown: 'Genre', kind: 'text', options: ['Meubles', 'Livres', 'Jouets', 'Sport', 'Fournitures scolaires', 'Art et artisanat', 'Animaux', 'Bébé', 'Instruments de musique'], placeholder: 'Meubles', required: true },
      { id: 'marque', label: 'Marque', kind: 'text', placeholder: 'Facultatif', more: true },
      { id: 'dimension', label: 'Dimensions', kind: 'text', placeholder: '120 cm sur 60 cm', more: true },
      COLOR, DEFECTS,
    ],
  },
};

const isAsked = (field: Field, answers: Details): boolean => !field.when || field.when.is.includes(answers[field.when.field] as string);
/** Questions utiles pour cette catégorie, selon les réponses déjà données. */
export const fieldsOf = (category: string, answers: Details): Field[] => FORMS[category].fields.filter((field) => isAsked(field, answers));

const isAnswered = (value: unknown): value is string | string[] => (Array.isArray(value) ? value.length > 0 : typeof value === 'string' && value.trim() !== '');

export const missingFields = (category: string, answers: Details): Field[] =>
  fieldsOf(category, answers).filter((field) => field.required && !isAnswered(answers[field.id]));

/** Garde seulement les réponses aux questions encore posées. */
export const cleanDetails = (category: string, answers: Details): Details => {
  const kept = fieldsOf(category, answers).filter(({ id }) => isAnswered(answers[id])).map(({ id }) => {
    const value = answers[id];
    return [id, Array.isArray(value) ? value : value.trim().slice(0, 120)];
  });
  return { rayon: category, ...Object.fromEntries(kept) };
};

/** Une réponse vient de la base : on n'affiche que du texte. */
const asText = (value: unknown): string =>
  Array.isArray(value) ? value.filter((one) => typeof one === 'string').join(', ') : typeof value === 'string' ? value : '';

const formatDate = (value: string) => value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');

export interface Described { category: string; title: string; details?: Details | null }

/** Réponses à montrer à l'acheteur. L'unité du prix est déjà à côté du prix. */
export const detailFacts = (item: Described): { label: string; value: string }[] => {
  const answers = item.details;
  const form = answers && FORMS[categoryOf(item).id];
  if (!form) return [];
  return form.fields.filter((field) => field.id !== 'unite' && isAsked(field, answers)).flatMap((field) => {
    const text = asText(answers[field.id]);
    if (!text) return [];
    const number = field.kind === 'number' && field.id !== 'annee' && /^\d+$/.test(text) ? Number(text).toLocaleString('fr-FR') : text;
    return [{ label: field.shown ?? field.label, value: field.kind === 'date' ? formatDate(text) : [number, field.unit].filter(Boolean).join(' ') }];
  });
};

/** Texte où chercher : « 128 Go », « Himbi », « À louer ». */
export const detailText = (item: { details?: Details | null }): string =>
  item.details ? Object.entries(item.details).filter(([id]) => id !== 'rayon').map(([, value]) => asText(value)).join(' ') : '';

/** « par mois », « par kg ». Vide si le prix est simplement celui du produit. */
export const priceUnit = (item: { details?: Details | null }): string => {
  const unit = asText(item.details?.unite);
  return unit && unit !== 'travail' && unit !== 'pièce' ? `par ${unit}` : '';
};

/** Filtres propres à une catégorie, avec les réponses présentes dans les annonces. */
export const filtersOf = (category: string, items: Described[]): { id: string; label: string; options: string[] }[] =>
  FORMS[category].fields.filter((field) => field.filter).flatMap((field) => {
    const options = [...new Set(items.map((item) => asText(item.details?.[field.id])).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    return options.length > 1 ? [{ id: field.id, label: field.shown ?? field.label, options }] : [];
  });
