export type SessionUser = {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  role: string;
  charityId?: string;
  permissions?: string[];
  profileImage?: string;
  token: string;
  refreshToken: string;
};

export type ProductImage = { url?: string; altText?: string };

export type Product = {
  _id?: string;
  id?: string;
  slug?: string;
  name?: string;
  price?: number | string;
  charityProfit?: number;
  sellerSharePercent?: number;
  images?: ProductImage[];
  videos?: ProductImage[];
  category?: string;
  subcategory?: string;
  condition?: string;
  brand?: string;
  size?: string;
  color?: string;
  material?: string;
  additionalInfo?: string;
  status?: string;
  selectedCharityName?: string;
  selectedCharityId?: string;
  charity?: { _id?: string; id?: string; charityName?: string; profileImage?: string; storefrontId?: string } | string;
  seller?: { _id?: string; id?: string; firstName?: string; lastName?: string; profileImage?: string; address?: { city?: string; state?: string; country?: string } } | string;
  checkoutMode?: string;
  affiliateUrl?: string;
  ebayAffiliateUrl?: string;
  outboundUrl?: string;
  stockRemaining?: number;
  quantity?: number;
  isArchived?: boolean;
  fulfillmentType?: string;
  weight?: string | number;
  dimensions?: { height?: string; width?: string; depth?: string };
  sellAreas?: string[] | string;
  isPromoted?: boolean;
  createdAt?: string;
  sellerType?: string;
};

export type CartLine = {
  product: Product;
  quantity: number;
};

export type Charity = {
  _id?: string;
  charityName?: string;
  description?: string;
  profileImage?: string;
  charityBannerImage?: string;
  storefrontId?: string;
  charityNumber?: string;
  websiteLink?: string;
  phoneNumber?: string;
};

export type LocalFile = {
  uri: string;
  type: string;
  name: string;
};

export function productId(product: Product) {
  return String(product._id || product.id || '');
}

export function productSlug(product: Product) {
  return String(product.slug || product._id || product.id || '');
}

export function productImage(product: Product) {
  return product.images?.find(image => image?.url)?.url || '';
}

export function charityName(product: Product) {
  if (product.selectedCharityName) return product.selectedCharityName;
  if (product.charity && typeof product.charity === 'object') return product.charity.charityName || 'Charity';
  return 'Charity';
}

export function partyId(value: Product['seller'] | Product['charity']) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return String(value._id || value.id || '');
}

export function displayName(user?: Pick<SessionUser, 'name' | 'firstName' | 'lastName' | 'email'> | null) {
  if (!user) return '';
  if (user.name) return user.name;
  const full = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return full || user.email || 'My account';
}
