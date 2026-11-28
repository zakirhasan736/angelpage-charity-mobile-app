import { Linking } from 'react-native';
import { apiBase } from '../services/api';
import { productId, type Product } from '../types';

export function isPartnerListing(product: Pick<Product, 'checkoutMode'>) {
  return product.checkoutMode === 'ebay_redirect' || product.checkoutMode === 'affiliate_redirect';
}

function partnerHost(product: Pick<Product, 'checkoutMode' | 'affiliateUrl' | 'ebayAffiliateUrl' | 'outboundUrl'>) {
  const link = product.outboundUrl || product.ebayAffiliateUrl || product.affiliateUrl || '';
  if (product.checkoutMode === 'ebay_redirect' || /ebay\./i.test(link)) return 'eBay';
  if (/amazon\./i.test(link)) return 'Amazon';
  try {
    const host = new URL(link).hostname.replace(/^www\./, '');
    if (host) return host;
  } catch {
    return '';
  }
  return '';
}

export function partnerLabel(product: Pick<Product, 'checkoutMode' | 'affiliateUrl' | 'ebayAffiliateUrl' | 'outboundUrl'>) {
  const host = partnerHost(product);
  return host ? `Buy on ${host}` : 'Buy on partner site';
}

export function partnerChip(product: Pick<Product, 'checkoutMode' | 'affiliateUrl' | 'ebayAffiliateUrl' | 'outboundUrl'>) {
  const host = partnerHost(product);
  return host ? `Sold on ${host}` : 'Sold on a partner site';
}

/** Opens the API redirect, which counts the click and sends the buyer to the partner. */
export async function openPartnerListing(product: Product) {
  const id = productId(product);
  if (!id) throw new Error('This partner listing has no id.');
  await Linking.openURL(`${apiBase}/products/${id}/go`);
}
