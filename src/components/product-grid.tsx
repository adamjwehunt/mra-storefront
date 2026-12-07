import Image from "next/image";
import Link from "next/link";
import { displayProductTitle, formatMoney, getProductImage, type CatalogProduct } from "@/lib/catalog";

/** "From $16" when sizes differ in price, otherwise the single price. */
export function formatPriceLabel(priceRange: CatalogProduct["priceRange"]) {
  const min = formatMoney(priceRange.min);
  return min === formatMoney(priceRange.max) ? min : `From ${min}`;
}

export function ProductGrid({ products, className, label = "Selected products" }: { products: CatalogProduct[]; className?: string; label?: string }) {
  return (
    <section className={className ? `product-grid ${className}` : "product-grid"} aria-label={label}>
      {products.map((product) => (
        <Link className="product-tile" key={product.id} href={`/products/${product.handle}`} aria-label={`View ${displayProductTitle(product)}`}>
          <div className="product-tile__image"><Image src={getProductImage(product.featuredImage).url} alt={getProductImage(product.featuredImage).alt} fill loading="lazy" sizes="(max-width: 700px) calc(100vw - 2.5rem), (max-width: 900px) 30vw, 25vw" /></div>
          <div className="product-tile__caption"><span>{displayProductTitle(product)}</span><span className={product.availableForSale ? undefined : "product-tile__price--muted"}>{formatPriceLabel(product.priceRange)}</span>{!product.availableForSale && <span className="product-tile__sold-out">Sold out</span>}</div>
        </Link>
      ))}
    </section>
  );
}
