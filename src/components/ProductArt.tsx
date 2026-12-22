import type { Product, ProductShape } from '@/lib/types';

const PRODUCT_IMAGES: Record<string, string> = {
  e1: '/images/products/e1.png',
  e2: '/images/products/e2.png',
  e3: '/images/products/e3.png',
  e4: '/images/products/e4.png',
  e5: '/images/products/e5.png',
  e6: '/images/products/e6.png',
  e7: '/images/products/e7.png',
  h1: '/images/products/h1.png',
  h2: '/images/products/h2.png',
  h3: '/images/products/h3.png',
  h4: '/images/products/h4.png',
  h5: '/images/products/h5.png',
  h6: '/images/products/h6.png',
  s1: '/images/products/s1.png',
  s2: '/images/products/s2.png',
  s3: '/images/products/s3.png',
  s4: '/images/products/s4.png',
  s5: '/images/products/s5.png',
  s6: '/images/products/s6.png',
  p1: '/images/products/p1.svg',
  p2: '/images/products/p2.svg',
  p3: '/images/products/p3.svg',
  p4: '/images/products/p4.svg',
};

const SHAPE_FALLBACK: Record<ProductShape, string> = {
  bottle: '/images/products/e1.png',
  mist: '/images/products/e3.png',
  oil: '/images/products/e4.png',
  box: '/images/products/e5.png',
  minis: '/images/products/e6.png',
  wig: '/images/products/h1.png',
  bob: '/images/products/h2.png',
  weave: '/images/products/h3.png',
  closure: '/images/products/h4.png',
  serum: '/images/products/h5.png',
  sandal: '/images/products/s1.png',
  mule: '/images/products/s2.png',
  heel: '/images/products/s5.png',
  sneaker: '/images/products/s4.png',
  jar: '/images/products/p1.svg',
  pouch: '/images/products/p3.svg',
};

export function ProductArt({
  product,
  transform,
  transformOrigin = 'center center',
}: {
  product: Pick<Product, 'id' | 'name' | 'shape' | 'c' | 'image'>;
  transform?: string;
  transformOrigin?: string;
  size?: string;
}) {
  const src =
    product.image ||
    PRODUCT_IMAGES[product.id] ||
    SHAPE_FALLBACK[product.shape] ||
    '/images/products/e1.png';

  return (
    <img
      src={src}
      alt={product.name || 'Produit Rak Group'}
      className="prod-photo"
      loading="lazy"
      style={{
        width: '100%',
        height: '100%',
        maxWidth: '100%',
        maxHeight: '100%',
        objectFit: 'contain',
        objectPosition: 'center center',
        display: 'block',
        transform,
        transformOrigin,
        transition: 'transform 0.55s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    />
  );
}
