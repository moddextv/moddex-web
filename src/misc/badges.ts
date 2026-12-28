// FrankerFaceZ densities: 18, 36 and 72 px
type ChatUrls = { 1: string; 2: string; 4: string };

// match on slug, name is display text
export interface Badge {
  id: number;
  slug: string;
  name: string;
  svg: string;
}

export interface BadgesProps {
  badges?: Badge[];
  size?: number;
  className?: string;
}

// the catalogue entry, not the lean badge on a user; admin keys on name
export interface BadgeCatalogueEntry {
  slug: string;
  name: string;
  order: number | null;
  wearable: boolean;
  variantOf: string | null;
  unlockCents: number | null;
  staticOf: string | null;
  priceCents: number | null;
  saleFrom: string | null;
  saleUntil: string | null;
  visibility?: 'public' | 'private' | 'draft';
  holders: number | null;
  wearers?: number;
  images: {
    icon: { svg: string; png: string };
    chat: ChatUrls;
  };
}

export interface ChatBadge {
  slug: string;
  name: string;
  images: ChatUrls;
}
