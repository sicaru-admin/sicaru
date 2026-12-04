"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { HttpTypes } from "@medusajs/types";
import { Search } from "lucide-react";
import { matchesProductQuery } from "@/lib/product-retail";
import { prioritizeProductsWithPhoto } from "@/lib/catalog-display";
import { ProductCatalogCard } from "@/components/products/ProductCatalogCard";
import { ShippingInquiryHint } from "@/components/checkout/ShippingInquiryHint";
import { getCatalogCategoryWhatsAppHref, getCatalogSearchWhatsAppHref } from "@/lib/catalog-inquiry";

const CATEGORY_LINKS = [
  {
    href: "/categorias/tratamientos-y-mascarillas",
    label: "Tratamientos y mascarillas",
  },
  {
    href: "/categorias/color-y-tintes",
    label: "Color y tintes",
  },
  {
    href: "/categorias/styling-y-acabado",
    label: "Styling y acabado",
  },
  {
    href: getCatalogCategoryWhatsAppHref("Herramientas profesionales"),
    label: "Herramientas · Consultar opciones",
  },
  {
    href: "/categorias/shampoo-y-acondicionador",
    label: "Shampoo y acondicionador",
  },
];

export function ProductosContent({
  products,
  initialQuery = "",
  catalogUnavailable = false,
}: {
  products: HttpTypes.StoreProduct[];
  initialQuery?: string;
  catalogUnavailable?: boolean;
}) {
  const [query, setQuery] = useState(initialQuery);
  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("es-MX");

    if (!normalizedQuery) return prioritizeProductsWithPhoto(products);

    return prioritizeProductsWithPhoto(products.filter((product) => matchesProductQuery(product, normalizedQuery)));
  }, [products, query]);

  const hasQuery = query.trim().length > 0;

  return (
    <section className="bg-[#faf8f5] py-10 md:py-12 lg:py-14">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8 lg:px-10">
        <nav id="categorias" aria-label="Categorías de productos" className="mb-10 md:mb-12">
          <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8e7a9e]">
                Explora por categoría
              </p>
              <h2 className="mt-2 font-heading text-2xl font-medium text-[#2e2b2b] md:text-3xl">
                Explora por categoría
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 border-y border-[#efe7dd] min-[360px]:grid-cols-2 lg:grid-cols-5">
            {CATEGORY_LINKS.map((category, index) => (
              <Link
                key={category.href}
                href={category.href}
                target={category.href.startsWith("https://") ? "_blank" : undefined}
                rel={category.href.startsWith("https://") ? "noopener noreferrer" : undefined}
                className="group flex min-h-[76px] flex-col justify-between border-b border-[#efe7dd] px-4 py-4 text-left transition-colors duration-[200ms] hover:bg-[#f5f1eb] focus:outline-none focus-visible:bg-[#f5f1eb] focus-visible:shadow-[inset_0_-3px_0_#7f6d8a] min-[360px]:border-r lg:border-b-0"
              >
                <span className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-[#9b89a8]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="mt-2 text-sm font-semibold leading-5 text-[#2e2b2b] transition-colors group-hover:text-[#7f6d8a]">
                  {category.label}
                </span>
              </Link>
            ))}
          </div>
        </nav>

        <div className="mb-8 border-y border-[#efe7dd] py-6 md:mb-10 md:py-7">
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(320px,0.48fr)] md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8e7a9e]">
                Catálogo completo
              </p>
              <h2 className="mt-2 font-heading text-2xl font-medium text-[#2e2b2b] md:text-3xl">
                Todos los productos
              </h2>
            </div>

            <div className="w-full">
              <label
                htmlFor="productos-search"
                className="mb-2 block text-sm font-semibold text-[#2e2b2b]"
              >
                Buscar en productos
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8e7a9e]" />
                <input
                  id="productos-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar por producto, marca o necesidad"
                  className="sicaru-input h-12 w-full pl-12 pr-4 text-sm outline-none transition-colors placeholder:text-[#2e2b2b]/40 focus:border-[#7f6d8a] focus-visible:shadow-[0_0_0_3px_rgba(127,109,138,0.16)]"
                />
              </div>
            </div>
          </div>

          <p
            className="mt-5 text-sm font-medium text-[#2e2b2b]/65"
            aria-live="polite"
          >
            {catalogUnavailable
              ? "Catálogo temporalmente no disponible"
              : <>{filteredProducts.length} producto{filteredProducts.length !== 1 ? "s" : ""}{hasQuery ? ` encontrado${filteredProducts.length !== 1 ? "s" : ""}` : " en el catálogo"}</>}
          </p>
          <ShippingInquiryHint className="mt-2" />
        </div>

        {catalogUnavailable ? (
          <div data-testid="catalog-unavailable" role="status" className="border border-[#efe7dd] bg-[#f5f1eb] px-5 py-14 text-center md:px-8 md:py-16">
            <h2 className="font-heading text-2xl font-medium text-[#2e2b2b] md:text-3xl">No pudimos cargar el catálogo por ahora</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#2e2b2b]/75">
              Puede ser un problema temporal de conexión; no significa que los productos estén agotados. Podemos ayudarte directamente.
            </p>
            <a
              href={getCatalogSearchWhatsAppHref(query)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#7f6d8a] px-5 py-3 text-sm font-semibold text-white hover:bg-[#6c5c76]"
            >
              Consultar por WhatsApp
            </a>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="border border-[#efe7dd] bg-[#f5f1eb] px-5 py-14 text-center md:px-8 md:py-16">
            <h2 className="font-heading text-2xl font-medium text-[#2e2b2b] md:text-3xl">
              {products.length === 0 && !hasQuery ? "No hay productos para mostrar por ahora" : "No encontramos productos con esa búsqueda"}
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#2e2b2b]/65">
              {products.length === 0 && !hasQuery ? "¿Buscas algo en particular? Te ayudamos a encontrarlo." : "El catálogo web aún es una selección. Podemos revisar por WhatsApp si manejamos lo que buscas, sin compromiso de compra."}
            </p>
            {hasQuery ? (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
                <a
                  href={getCatalogSearchWhatsAppHref(query)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#7f6d8a] px-5 py-3 text-sm font-semibold text-white hover:bg-[#6c5c76] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7f6d8a]"
                >
                  Consultar esta búsqueda por WhatsApp
                </a>
                <button type="button" onClick={() => setQuery("")} className="inline-flex min-h-11 items-center text-sm font-semibold text-[#7f6d8a] underline underline-offset-4">Limpiar búsqueda</button>
              </div>
            ) : (
              <a href="https://wa.me/528281136652" target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-[#7f6d8a] underline underline-offset-4">Escríbenos por WhatsApp</a>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCatalogCard key={product.id} product={product} fromSearch={hasQuery} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
