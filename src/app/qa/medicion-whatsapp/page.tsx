import type { Metadata } from "next";
import type { HttpTypes } from "@medusajs/types";
import { notFound } from "next/navigation";
import { ProductActions } from "@/components/product/ProductActions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Revisión de medición de WhatsApp",
  robots: { index: false, follow: false },
};

const fixture = {
  id: "prod_demo",
  title: "Producto de prueba",
  handle: "producto-de-prueba",
  options: [],
  variants: [
    { id: "variant_demo100", title: "Variante A", manage_inventory: true, allow_backorder: false },
    { id: "variant_demo200", title: "Variante B", manage_inventory: true, allow_backorder: false },
  ],
} as unknown as HttpTypes.StoreProduct;

export default function WhatsAppMeasurementPreview() {
  if (process.env.VERCEL_ENV === "production" ||
      process.env.VERCEL_ENV !== "preview" && process.env.WHATSAPP_MEASUREMENT_LOCAL !== "1") notFound();

  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <h1 className="mb-3 text-2xl font-semibold">Revisión de WhatsApp</h1>
      <p className="mb-6 text-sm">
        Ficha de prueba. Elige una variante y abre WhatsApp para comprobar el enlace. Deja el mensaje sin enviar.
      </p>
      <ProductActions product={fixture} />
    </main>
  );
}
