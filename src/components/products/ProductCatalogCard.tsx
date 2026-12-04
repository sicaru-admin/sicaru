import type { HttpTypes } from "@medusajs/types";
import { RetailProductCard } from "./RetailProductCard";

export function ProductCatalogCard({ product, fromSearch }: { product: HttpTypes.StoreProduct; fromSearch?: boolean }) {
  return <RetailProductCard product={product} fromSearch={fromSearch} />;
}
