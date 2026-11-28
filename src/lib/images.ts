import { SITE_URL } from '@env';

const site = (SITE_URL || 'https://www.angelpage.shop').replace(/\/$/, '');

/** Same files as the website `public/images` folder, served from the live site. */
export function siteImage(path: string) {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${site}${clean}`;
}

export function topicImage(categoryId: string) {
  return siteImage(`/images/home/category/topics/${categoryId}.jpg`);
}

export const CHARITY_PHOTOS = [1, 2, 3, 4, 5, 6].map(n => siteImage(`/images/charity/charity${n}.png`));
export const BLOG_PHOTOS = [1, 2, 3, 4, 5, 6].map(n => siteImage(`/images/blog/blog${n}.jpg`));

export const SITE = {
  hero1: siteImage('/images/home/home-banner-modal-1.jpg'),
  hero2: siteImage('/images/home/home-banner-modal-2.jpg'),
  hero3: siteImage('/images/home/home-banner-modal-3.jpg'),
  seller: siteImage('/images/home/how-it-works-modal-img1.jpeg'),
  buyer: siteImage('/images/home/how-it-works-modal-img2.jpeg'),
  about: siteImage('/images/home/about-sec-modal-img.jpeg'),
  gallery1: siteImage('/images/home/info-gallery/gallery-img1.jpeg'),
  howBanner: siteImage('/images/how-it-works/banner-image.jpg'),
  mission: siteImage('/images/how-it-works/mission.png'),
  authHero: siteImage('/images/auth/hero.jpg'),
  blogHero: siteImage('/images/blog/hero.png'),
  eventHero: siteImage('/images/events/charity_event_hero.jpg'),
  donation: siteImage('/images/events/donation_hands.jpg'),
  poll: siteImage('/images/events/community_poll_bg.jpg'),
  storeBanner: siteImage('/images/charity-storefront/charity-banner-img1.png'),
  productPlaceholder: siteImage('/images/products/product-view-img1.jpeg'),
  impact: siteImage('/images/design-events-giving/impact_reel_child_1783397355399.jpg'),
};
