export function isWhatsAppMeasurementEnabled(env: NodeJS.ProcessEnv = process.env) {
  if (env.VERCEL_ENV === "production") return env.WHATSAPP_MEASUREMENT_ENABLED === "1";
  return env.VERCEL_ENV === "preview" || env.WHATSAPP_MEASUREMENT_LOCAL === "1";
}

const sources = ["ficha", "busqueda", "catalogo", "carrito", "contacto"] as const;
type Source = typeof sources[number];

const publicProduct = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const publicVariant = /^variant_[A-Za-z0-9]{4,64}$/;

export function parseWhatsAppClick(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { source, product, variants } = input as Record<string, unknown>;

  if (Object.keys(input).length !== 3 || !sources.includes(source as Source) ||
      !(product === null || typeof product === "string" && product.length <= 96 && publicProduct.test(product)) ||
      !Array.isArray(variants) || variants.length > 12 ||
      !variants.every((id) => typeof id === "string" && publicVariant.test(id))) return null;

  if (source === "contacto" && (product || variants.length) ||
      source === "carrito" && (product || !variants.length) ||
      source !== "contacto" && source !== "carrito" && (!product || variants.length > 1)) return null;

  return {
    type: "whatsapp_click",
    source: source as Source,
    product,
    variants: [...new Set<string>(variants)],
  } as const;
}
