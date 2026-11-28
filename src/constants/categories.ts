export type Category = {
  id: string;
  name: string;
  subCategories: { id: string; name: string }[];
};

export const FALLBACK_CATEGORIES: Category[] = [
  {
    id: 'women',
    name: 'Women',
    subCategories: [
      { id: 'dresses', name: 'Dresses' },
      { id: 'tops', name: 'Tops' },
      { id: 'jeans', name: 'Jeans' },
      { id: 'jackets', name: 'Jackets' },
      { id: 'coats', name: 'Coats' },
    ],
  },
  {
    id: 'men',
    name: 'Men',
    subCategories: [
      { id: 'shirts', name: 'Shirts' },
      { id: 'trousers', name: 'Trousers' },
      { id: 'jackets', name: 'Jackets' },
      { id: 'jeans', name: 'Jeans' },
    ],
  },
  {
    id: 'children',
    name: 'Children',
    subCategories: [
      { id: 'clothing', name: 'Clothing' },
      { id: 'shoes', name: 'Shoes' },
      { id: 'accessories', name: 'Accessories' },
    ],
  },
  { id: 'shoes', name: 'Shoes', subCategories: [{ id: 'trainers', name: 'Trainers' }, { id: 'boots', name: 'Boots' }] },
  { id: 'bags', name: 'Bags', subCategories: [{ id: 'handbags', name: 'Handbags' }, { id: 'backpacks', name: 'Backpacks' }] },
  { id: 'accessories', name: 'Accessories', subCategories: [{ id: 'sunglasses', name: 'Sunglasses' }, { id: 'hats', name: 'Hats' }] },
  { id: 'jewellery', name: 'Jewellery', subCategories: [{ id: 'earrings', name: 'Earrings' }, { id: 'necklaces', name: 'Necklaces' }] },
  { id: 'homeware', name: 'Homeware', subCategories: [{ id: 'decor', name: 'Decor' }, { id: 'kitchenware', name: 'Kitchenware' }] },
  { id: 'books', name: 'Books', subCategories: [{ id: 'fiction', name: 'Fiction' }, { id: 'non-fiction', name: 'Non-Fiction' }] },
  { id: 'electronics', name: 'Electronics', subCategories: [{ id: 'phones', name: 'Phones' }, { id: 'laptops', name: 'Laptops' }] },
];
