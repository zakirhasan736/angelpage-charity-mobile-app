export const HERO = [
  {
    tab: 'Choose your split',
    eyebrow: 'Giving has never been easier',
    title: 'Give up to 90% of every sale to a cause you love.',
    body: 'Sell what you no longer need and decide how much of each sale goes to the charity you care about. Buyers see the split before they pay.',
  },
  {
    tab: 'Verified charities',
    eyebrow: 'Charities you can trust',
    title: 'Shop pre-loved from charities we check first.',
    body: 'Every charity is reviewed before its storefront opens. Browse their shops in the United States, Canada and the United Kingdom.',
  },
  {
    tab: 'Every sale counts',
    eyebrow: 'Your impact matters',
    title: 'Every purchase funds a better tomorrow.',
    body: 'Buy something you love, see exactly how much reaches the cause, and relax: your payment is held until the item arrives.',
  },
];

export const SELLER_STEPS = [
  { title: 'List in minutes', text: 'A few photos, a price and a short description.' },
  { title: 'Pick a charity and split', text: 'Give up to 90%, or keep part of the sale.' },
  { title: 'Ship and get paid', text: 'Funds are released once the buyer has the item.' },
];

export const BUYER_STEPS = [
  { title: 'Find something you love', text: 'Fashion, homeware, books, electronics and more.' },
  { title: 'See where the money goes', text: 'The charity share is on every product.' },
  { title: 'Pay safely', text: 'Your payment is held until the order is delivered.' },
];

export const MISSION = [
  {
    title: 'You choose the split',
    body: 'After a 10% platform fee, sellers decide how much goes to their charity, up to 90% of the price.',
  },
  {
    title: 'Who we are',
    body: 'A marketplace built for people and businesses who want everyday buying and selling to support the charities they love.',
  },
  {
    title: 'For businesses',
    body: 'Brands can sell new products and excess stock to meet their CSR goals while funding a charity they choose.',
  },
  {
    title: 'Good for the planet',
    body: 'Every pre-loved sale keeps a useful item in circulation and out of landfill.',
  },
];

export const FAQS = [
  {
    question: 'What is Angelpage?',
    answer:
      'Angelpage is a charity marketplace. People buy and sell pre-loved goods, and the seller chooses how much of the sale goes to a charity. The shop started in the United States and also sells in Canada and the United Kingdom.',
  },
  {
    question: 'Where does Angelpage sell?',
    answer:
      'Angelpage sells in the United States, Canada, and the United Kingdom. The marketplace started in the United States.',
  },
  {
    question: 'How does a purchase support a charity?',
    answer:
      'The seller lists a real item, chooses a charity, and chooses the split. The buyer pays for the item. The charity share from that sale goes to the chosen charity.',
  },
  {
    question: 'What can I sell on Angelpage?',
    answer:
      'Sellers list pre-loved goods such as clothing, shoes, bags, jewellery, accessories, homeware, books, and electronics.',
  },
  {
    question: 'Which currency is used at checkout?',
    answer:
      'Checkout uses US dollars in the United States, Canadian dollars in Canada, and pounds in the United Kingdom. The listed amount stays the same number in the local currency.',
  },
  {
    question: 'When is the seller paid?',
    answer:
      'Payment is held until the buyer has the item. Escrow releases after 14 days, or earlier when the order is confirmed.',
  },
];

export const COUNTRIES = ['United States', 'Canada', 'United Kingdom'];

export const CONDITIONS = ['New with tags', 'New without tags', 'Very good', 'Good', 'Satisfactory'];

export const FULFILLMENT = [
  { id: 'uk_shipping', label: 'Ship it' },
  { id: 'personal_delivery', label: 'I can deliver' },
  { id: 'self_collect', label: 'Buyer collects' },
  { id: 'local_only', label: 'Local only' },
] as const;
