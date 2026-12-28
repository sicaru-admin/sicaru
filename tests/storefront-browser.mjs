import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { assertPublicPage } from "./helpers/public-link-validation.mjs";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const { chromium, devices } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

const baseUrl = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
let offline = false;
let paymentRequests = 0;
let shippingRequests = 0;
let cartWriteRequests = 0;
let lastVariantId;
const variant = { id: "variant_250", title: "250 ml", options: [], manage_inventory: true, inventory_quantity: 5, metadata: { storefront_price_approved: true, storefront_inventory_verified: true }, calculated_price: { calculated_amount: 199, original_amount: 199, currency_code: "mxn" } };
const product = { id: "prod_test", title: "Tratamiento de prueba", handle: "tratamiento-prueba", subtitle: "Cuidado capilar", description: "Producto aislado para las pruebas del storefront.", thumbnail: "/images/products-hero/voglia-total-repair.webp", images: [], options: [], variants: [variant, { ...variant, id: "variant_500", title: "500 ml", metadata: {}, calculated_price: { calculated_amount: 299, currency_code: "mxn" } }], collection: { id: "col_voglia", title: "Voglia", handle: "voglia" } };
const products = [product,
  { ...product, id: "prod_unapproved", title: "Producto sin precio aprobado", handle: "sin-aprobacion", variants: [{ ...variant, id: "variant_unapproved", inventory_quantity: 0, metadata: {}, calculated_price: { calculated_amount: 987.65, currency_code: "mxn" } }] },
  { ...product, id: "prod_missing", title: "Producto sin fotografía", handle: "sin-foto", thumbnail: "/images/foto-que-no-existe.jpg", variants: [{ id: "variant_unknown", title: "Default Variant", metadata: {} }] },
  { ...product, id: "prod_no_photo", title: "Producto sin imagen registrada", handle: "sin-imagen-registrada", thumbnail: null, images: [], variants: [{ id: "variant_no_photo", title: "250 ml", metadata: {} }] },
];
// Include a legacy shipping method to prove it is never shown as an active rate.
const cart = { id: "cart_test", items: [], total: 0, subtotal: 0, item_subtotal: 0, item_total: 0, shipping_total: 149, shipping_subtotal: 149, shipping_methods: [{ id: "old_dhl", name: "DHL provisional" }] };
function recalculate() {
  cart.item_subtotal = cart.item_total = cart.items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  cart.subtotal = cart.total = cart.item_total + 149;
}
const backend = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:9000");
  res.setHeader("Access-Control-Allow-Origin", baseUrl);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "content-type,x-publishable-api-key,authorization,x-medusa-locale");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  res.setHeader("Content-Type", "application/json");
  if (req.method === "OPTIONS") { res.end(); return; }
  if (/payment|complete/.test(url.pathname)) paymentRequests++;
  if (/shipping-options|fulfillment|dhl/i.test(url.pathname)) shippingRequests++;
  if (
    url.pathname.startsWith("/store/carts") &&
    ["POST", "PATCH", "DELETE"].includes(req.method ?? "")
  ) {
    cartWriteRequests++;
  }
  if (offline) { res.statusCode = 503; res.end(JSON.stringify({ message: "Backend offline for test" })); return; }
  let result;
  if (url.pathname === "/store/regions") result = { regions: [{ id: "reg_mx", name: "México", currency_code: "mxn" }] };
  else if (url.pathname === "/store/products") {
    const handle = url.searchParams.get("handle");
    const selection = handle ? products.filter((item) => item.handle === handle) : products;
    result = { products: selection, count: selection.length, offset: 0, limit: 20 };
  } else if (url.pathname === "/store/product-categories") result = { product_categories: [{ id: "cat_color", name: "Coloración", handle: "color-y-tintes" }], count: 1 };
  else if (url.pathname === "/store/collections") result = { collections: [{ id: "col_voglia", title: "Voglia", handle: "voglia" }], count: 1 };
  else if (url.pathname.startsWith("/store/carts")) {
    if (req.method === "POST") {
      let body = ""; for await (const chunk of req) body += chunk;
      const data = body ? JSON.parse(body) : {};
      if (url.pathname === "/store/carts") cart.items = [];
      else if (url.pathname.endsWith("/line-items")) {
        lastVariantId = data.variant_id;
        cart.items = [{ id: "item_test", title: product.title, variant_title: "250 ml", variant_id: data.variant_id, quantity: data.quantity, unit_price: 199, thumbnail: product.thumbnail }];
      } else if (url.pathname.endsWith("/line-items/item_test")) cart.items[0].quantity = data.quantity;
      recalculate();
    }
    result = { cart };
  } else { res.statusCode = 404; result = { message: "Not found" }; }
  res.end(JSON.stringify(result));
});
await new Promise((resolve) => backend.listen(9000, "127.0.0.1", resolve));
await mkdir("artifacts", { recursive: true });
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
let activePage;
const swFile = new URL("../public/sw.js", import.meta.url);
const realWorker = await readFile(swFile, "utf8");
// Original alpha bounds let us detect accidental clipping of a package or label.
async function verifyRetailPresentation(page) {
  assert.deepEqual(await page.locator("main section[aria-labelledby]").evaluateAll((sections) => sections.map((section) => section.getAttribute("aria-labelledby"))), ["retail-hero", "home-categories", "home-brands", "home-featured", "belleza-identidad"]);
  const about = page.getByRole("link", { name: "Conoce SICARÚ", exact: true });
  assert.equal(await about.getAttribute("href"), "/nosotros");
  const photoBounds = {
    "voglia-total-repair.webp": [438, 114, 754, 1286],
    "vitale-bifase-pro-keratin.webp": [461, 69, 728, 1328],
    "hidra-color-mask.webp": [339, 158, 867, 1315],
    "voglia-color-fun.webp": [443, 135, 751, 1285],
    "navaja-profesional.webp": [504, 111, 731, 1286],
  };
  for (const img of await page.locator('[aria-labelledby="retail-hero"] img, [aria-labelledby="home-categories"] img').all()) {
    if (!(await img.isVisible())) continue;
    const result = await img.evaluate((element, bounds) => {
      const src = new URL(element.currentSrc, location.href);
      const name = (src.searchParams.get("url") || src.pathname).split("/").pop();
      const box = element.getBoundingClientRect();
      const [left, top, right, bottom] = bounds[name];
      // object-contain scales to fit the entire package; object-cover fills and may crop.
      const fit = getComputedStyle(element).objectFit;
      const scale = (fit === "contain" ? Math.min : Math.max)(box.width / 1200, box.height / 1400);
      const offsetX = (box.width - 1200 * scale) / 2;
      const offsetY = (box.height - 1400 * scale) / 2;
      return { name, intact: offsetX + left * scale >= -1 && offsetY + top * scale >= -1 && offsetX + right * scale <= box.width + 1 && offsetY + bottom * scale <= box.height + 1 };
    }, photoBounds);
    assert.ok(result.intact, `Package cropped: ${result.name}`);
  }
  // Verify real opaque package bounds stay inside their card and away from its CTA.
  const treatmentCard = page.locator('[aria-labelledby="home-categories"] a[href="/categorias/tratamientos-y-mascarillas"]');
  const treatmentClear = await treatmentCard.evaluate((card) => {
    const img = card.querySelector("img");
    const cta = card.querySelector("span");
    if (!img || !cta) return false;
    const box = img.getBoundingClientRect();
    const tile = card.getBoundingClientRect();
    const button = cta.getBoundingClientRect();
    const scale = Math.min(box.width / 1200, box.height / 1400);
    const x = box.left + (box.width - 1200 * scale) / 2;
    const y = box.top + (box.height - 1400 * scale) / 2;
    const packageBounds = { left: x + 438 * scale, top: y + 114 * scale, right: x + 754 * scale, bottom: y + 1286 * scale };
    const contained = packageBounds.left >= tile.left - 1 && packageBounds.right <= tile.right + 1 && packageBounds.top >= tile.top - 1 && packageBounds.bottom <= tile.bottom + 1;
    const noOverlap = packageBounds.right <= button.left || packageBounds.left >= button.right || packageBounds.bottom <= button.top || packageBounds.top >= button.bottom;
    return contained && noOverlap;
  });
  assert.ok(treatmentClear, "The treatment package must be fully inside its card and unobstructed by the CTA");
  const hero = page.locator('[aria-labelledby="retail-hero"]');
  assert.ok(await hero.getByRole("link", { name: "Explorar productos", exact: true }).isVisible());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
}
async function loadPresentationPhotos(page) {
  for (const image of await page.locator("main img").all()) {
    if (!(await image.isVisible())) continue;
    // Scroll the containing link, not an overflow-clipped absolute image.
    // Otherwise Playwright can shift an overflow-hidden card internally and
    // make the saved screenshot appear to crop text that is actually intact.
    const parentLink = image.locator("xpath=ancestor::a[1]");
    if (await parentLink.count()) await parentLink.scrollIntoViewIfNeeded();
    else await image.scrollIntoViewIfNeeded();
    await image.evaluate((element) => element.decode());
  }
}
try {
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if ((await fetch(baseUrl)).ok) break; } catch {}
    if (attempt === 59) throw new Error("Storefront did not start");
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  for (const width of [320, 375, 390]) {
    offline = false;
    const context = await browser.newContext({ ...devices["iPhone 13"], viewport: { width, height: 844 }, deviceScaleFactor: 1 });
    const page = activePage = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Belleza profesional para ti y tu salón" }).waitFor();
    assert.equal(await page.getByText(/Catálogo informativo|Envíos online próximamente|Estamos preparando|El corazón de SICARÚ/).count(), 0);
    const search = page.getByRole("searchbox", { name: "Buscar tinte, tono, marca o producto", exact: true });
    assert.ok(await search.isVisible());
    assert.equal(await search.getAttribute("placeholder"), "Buscar tinte, tono, marca o producto...");
    await page.getByRole("button", { name: "Buscar", exact: true }).click();
    assert.ok(await search.evaluate((element) => element === document.activeElement));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const cards = page.getByTestId("retail-product-card");
    assert.equal(await cards.count(), 3);
    const unapproved = cards.filter({ has: page.getByRole("heading", { name: "Producto sin precio aprobado", exact: true }) });
    assert.equal(await unapproved.getByTestId("retail-price").innerText(), "Consultar precio");
    assert.equal(await unapproved.getByRole("button", { name: /Agregar/ }).count(), 0);
    assert.ok(await unapproved.getByText("Disponibilidad por confirmar", { exact: true }).isVisible());
    assert.ok(await unapproved.getByRole("link", { name: "Consultar Producto sin precio aprobado por WhatsApp" }).isVisible());
    // The expanded categories block can push featured photos below the first viewport.
    // Scroll the broken-image fixture into view to trigger Next Image lazy loading,
    // then still require the real image-error fallback; do not skip the assertion.
    const missingPhotoCard = cards.filter({ has: page.getByRole("heading", { name: "Producto sin fotografía", exact: true }) });
    await missingPhotoCard.scrollIntoViewIfNeeded();
    await missingPhotoCard.getByText("Imagen no disponible").waitFor();
    await loadPresentationPhotos(page);
    await verifyRetailPresentation(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `artifacts/home-${width}.png`, fullPage: true });

    await search.fill("Voglia 500");
    await page.getByRole("button", { name: "Buscar productos", exact: true }).click();
    await page.waitForURL("**/productos?q=*");
    assert.equal(await page.getByTestId("retail-product-card").count(), 1);
    // The full catalog retains its text-only products, without giant empty photo frames.
    await page.goto(`${baseUrl}/productos`, { waitUntil: "networkidle" });
    const textOnly = page.getByTestId("retail-product-card").filter({
      has: page.getByRole("heading", { name: "Producto sin imagen registrada", exact: true }),
    });
    assert.equal(await textOnly.count(), 1);
    assert.equal(await textOnly.locator("img").count(), 0);
    assert.ok(await textOnly.getByText("Fotografía no disponible · consulta la presentación").isVisible());
    assert.ok(await textOnly.getByRole("link", { name: /Consultar Producto sin imagen registrada por WhatsApp/ }).isVisible());
    // Incomplete search results should produce a qualified WhatsApp consultation.
    await page.getByRole("searchbox", { name: "Buscar en productos" }).fill("pestañas KIKI MPC4");
    const missingInquiry = page.getByRole("link", { name: "Consultar esta búsqueda por WhatsApp" });
    assert.ok(await missingInquiry.isVisible());
    const inquiryUrl = new URL(await missingInquiry.getAttribute("href"));
    assert.equal(inquiryUrl.hostname, "wa.me");
    assert.equal(inquiryUrl.pathname, "/528281136652");
    assert.match(inquiryUrl.searchParams.get("text") || "", /pestañas KIKI MPC4/);
    assert.ok(await page.getByRole("button", { name: "Limpiar búsqueda" }).isVisible());
    await page.getByRole("button", { name: "Limpiar búsqueda" }).click();
    assert.ok(await textOnly.isVisible());
    const toolsLink = page.locator('nav[aria-label="Categorías de productos"] a[href^="https://wa.me/"]');
    assert.equal(await toolsLink.count(), 1);
    const toolsHref = new URL(await toolsLink.getAttribute("href"));
    assert.equal(toolsHref.hostname, "wa.me");
    assert.match(toolsHref.searchParams.get("text") || "", /Herramientas profesionales/);
    assert.equal(await toolsLink.getAttribute("target"), "_blank");
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.locator('[aria-labelledby="home-categories"] a[href="/categorias/color-y-tintes"]').click();
    await page.waitForURL("**/categorias/color-y-tintes");
    await page.getByRole("heading", { name: "Coloración", exact: true }).waitFor();
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    // The approved grid retains four destinations and adds a separate catalog CTA.
    const categoryDestinations = await page.locator('[aria-labelledby="home-categories"] a').evaluateAll(
      (links) => links.map((link) => link.getAttribute("href")).sort()
    );
    assert.deepEqual(categoryDestinations, [
      "/categorias/color-y-tintes",
      "https://wa.me/528281136652?text=Hola%2C%20me%20gustar%C3%ADa%20consultar%20herramientas%20de%20belleza%20y%20barber%C3%ADa.",
      "/categorias/tratamientos-y-mascarillas",
      "/productos",
      "/salon-pro",
    ].sort());
    assert.equal(await page.locator('[aria-labelledby="home-brands"] a').count(), 1);
    assert.equal(await page.locator('[aria-labelledby="home-brands"] a').getAttribute("href"), "/productos?q=Voglia");
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await page.locator("header").getByRole("link", { name: "Conócenos", exact: true }).click();
    await page.getByRole("heading", { name: "Conoce SICARÚ", exact: true }).waitFor();
    await page.goto(baseUrl, { waitUntil: "networkidle" });

    const current = page.getByTestId("retail-product-card").filter({ has: page.getByRole("heading", { name: "Tratamiento de prueba", exact: true }) });
    const select = current.getByRole("combobox", { name: "Variante de Tratamiento de prueba" });
    await select.selectOption("variant_250");
    assert.match(await current.getByTestId("retail-price").innerText(), /199/);
    await select.selectOption("variant_500");
    assert.equal(await current.getByTestId("retail-price").innerText(), "Consultar precio");
    await select.selectOption("variant_250");
    await current.getByRole("button", { name: "Agregar Tratamiento de prueba", exact: true }).click();
    await page.getByRole("heading", { name: "Tu Carrito (1)" }).waitFor();
    assert.equal(lastVariantId, undefined);
    assert.equal(cartWriteRequests, 0);
    const storedCatalogCart = await page.evaluate(() =>
      localStorage.getItem("sicaru_catalog_cart_v1")
    );
    assert.match(storedCatalogCart ?? "", /"variant_id":"variant_250"/);
    assert.match(storedCatalogCart ?? "", /"variant_title":"250 ml"/);
    await page.getByRole("button", { name: "Cerrar carrito" }).click();
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Abrir carrito" }).click();
    await page.getByRole("heading", { name: "Tu Carrito (1)" }).waitFor();
    await page.getByRole("button", { name: "Cerrar carrito" }).click();
    await page.goto(`${baseUrl}/carrito`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Aumentar cantidad de Tratamiento de prueba", exact: true }).click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll("span")].some((el) => el.textContent?.trim() === "2")
    );
    assert.equal(
      JSON.parse(await page.evaluate(() => localStorage.getItem("sicaru_catalog_cart_v1"))).items[0].quantity,
      2
    );
    assert.equal(cartWriteRequests, 0);
    await page.getByRole("button", { name: "Reducir cantidad de Tratamiento de prueba", exact: true }).click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll("span")].some((el) => el.textContent?.trim() === "1")
    );
    assert.equal(
      JSON.parse(await page.evaluate(() => localStorage.getItem("sicaru_catalog_cart_v1"))).items[0].quantity,
      1
    );
    assert.equal(cartWriteRequests, 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.equal(await page.getByText(/Gratis|149[.,]00|218[.,]38|280[.,]96|\$60/).count(), 0);
    assert.equal(
      await page.getByRole("link", { name: "Envíos por DHL · Cotización por WhatsApp" }).getAttribute("href"),
      "/envios"
    );
    assert.equal(await page.getByText(/Productos \(\d+\)/).count(), 0);
    assert.equal(await page.getByRole("link", { name: "Continuar al envío" }).count(), 0);
    const whatsappCart = page.getByRole("link", { name: "Consultar carrito por WhatsApp" });
    await whatsappCart.waitFor();
    const whatsappHref = await whatsappCart.getAttribute("href");
    assert.match(whatsappHref ?? "", /^https:\/\/wa\.me\/528281136652\?text=/);
    const whatsappMessage = decodeURIComponent((whatsappHref ?? "").split("?text=")[1] ?? "");
    assert.match(whatsappMessage, /Tratamiento de prueba/);
    assert.match(whatsappMessage, /Presentación: 250 ml/);
    assert.match(whatsappMessage, /Cantidad: 1/);
    assert.doesNotMatch(whatsappMessage, /199|299|Mercado Pago|DHL|envío/i);
    assert.equal(cartWriteRequests, 0);
    await page.goto(`${baseUrl}/checkout`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Envíos con DHL" }).waitFor();
    assert.ok(await page.getByText("Los pedidos y pagos en línea aún no están habilitados.").isVisible());
    assert.equal(await page.locator('input[name="cardNumber"], iframe').count(), 0);
    assert.equal(paymentRequests, 0);
    assert.equal(shippingRequests, 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.screenshot({ path: `artifacts/shipping-${width}.png`, fullPage: true });
    await page.goto(`${baseUrl}/envios`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Envíos con DHL" }).waitFor();
    assert.equal(await page.title(), "Envíos con DHL | SICARÚ");
    assert.equal(await page.getByText("Envíos online próximamente").count(), 0);
    const shippingNotice = page.getByRole("region", { name: "Envíos con DHL" });
    assert.doesNotMatch(await shippingNotice.innerText(), /\$|gratis|mismo día|automáticamente/i);
    assert.ok(await page.getByText("El costo del envío se cotiza antes de confirmar tu pedido, de acuerdo con el destino, peso, volumen y cobertura.").isVisible());
    assert.ok(await page.getByText("Algunas zonas extendidas pueden generar cargos adicionales.").isVisible());
    assert.equal(
      await page.getByRole("link", { name: "Cotizar pedido por WhatsApp" }).getAttribute("href"),
      "https://wa.me/528281136652"
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

    if (width === 390) {
      await page.goto(baseUrl, { waitUntil: "networkidle" });
      const cartBefore = await page.evaluate(() => localStorage.getItem("sicaru_cart_id"));
      await page.evaluate(async () => {
        const cache = await caches.open("legacy-storefront");
        await cache.put("/old-page", new Response("OLD SICARU"));
        sessionStorage.setItem("sicaru-cache-reset-2026-06-29", "done");
        sessionStorage.setItem("sicaru-retail-cache-2026-10-23", "done");
        sessionStorage.removeItem("sicaru-retail-refinement-2026-10-23");
      });
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.evaluate(async () => (await caches.keys()).includes("legacy-storefront")), false);
      assert.equal(await page.evaluate(() => localStorage.getItem("sicaru_cart_id")), cartBefore);

      // Simulate an installed app controlled by an old worker, then serve the real upgrade.
      await writeFile(swFile, `self.addEventListener("install",()=>self.skipWaiting());self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));self.addEventListener("fetch",e=>{if(e.request.mode==="navigate")e.respondWith(Promise.resolve(new Response("<html><body>OLD SICARU INSTALLED APP</body></html>",{headers:{"Content-Type":"text/html"}})));});`);
      await page.evaluate(async () => {
        await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) await new Promise((resolve) => navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }));
      });
      await page.goto(`${baseUrl}/?legacy=1`, { waitUntil: "networkidle" });
      await page.getByText("OLD SICARU INSTALLED APP").waitFor();
      await writeFile(swFile, realWorker);
      await page.evaluate(async () => { const registration = await navigator.serviceWorker.getRegistration(); await registration.update(); });
      await page.getByRole("heading", { name: "Belleza profesional para ti y tu salón" }).waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem("sicaru_cart_id")), cartBefore);
      assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
      await page.screenshot({ path: "artifacts/installed-app-updated-390.png", fullPage: true });
      console.log("PASS: installed app evicts stale worker/cache and preserves cart.");
    }

    if (width === 390) {
      const missing = await context.request.get(`${baseUrl}/productos/producto-ausente-fixture`);
      assert.equal(missing.status(), 404);
      const markup = await missing.text();
      assert.match(markup, /<meta[^>]*name="robots"[^>]*content="noindex"/);
      assert.doesNotMatch(markup, /<link[^>]*rel="canonical"/);
    }

    offline = true;
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.getByTestId("featured-recovery").waitFor();
    assert.equal(await page.getByTestId("retail-product-card").count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.screenshot({ path: `artifacts/offline-${width}.png`, fullPage: true });
    await page.goto(`${baseUrl}/productos`, { waitUntil: "networkidle" });
    const catalogUnavailable = page.getByTestId("catalog-unavailable");
    await catalogUnavailable.waitFor();
    assert.ok(await catalogUnavailable.getByRole("heading", { name: "No pudimos cargar el catálogo por ahora" }).isVisible());
    assert.ok(await catalogUnavailable.getByRole("link", { name: "Consultar por WhatsApp" }).isVisible());
    assert.equal(await page.getByText("0 productos en el catálogo").count(), 0);
    if (width === 390) {
      const unavailableProduct = await page.goto(`${baseUrl}/productos/backend-offline`, { waitUntil: "networkidle" });
      assert.equal(unavailableProduct.status(), 500);
      await page.getByRole("heading", { name: "No pudimos cargar esta página." }).waitFor();
      assert.equal(await page.locator('link[rel="canonical"]').count(), 0);
      assert.equal(await page.getByText(/Application error|server-side exception|Backend offline for test/).count(), 0);

      for (const path of ["/categorias/backend-offline", "/marcas/backend-offline"]) {
        await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
        await page.getByRole("heading", { name: /Esta selección no está disponible/ }).waitFor();
        assert.equal(await page.getByText(/Application error|server-side exception|Backend offline for test/).count(), 0);
      }
    }
    assert.deepEqual(pageErrors, []);
    await context.close();
    console.log(`PASS: ${width}px search, categories, brand links, images, approved prices, variants, cart quantities, shipping guard, recovery and no horizontal overflow.`);
  }
  offline = false;
  // Tablet uses the two-column category grid. Check it separately from iPhone flows.
  const tablet = await browser.newContext({ viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1 });
  const tabletPage = activePage = await tablet.newPage();
  await tabletPage.goto(baseUrl, { waitUntil: "networkidle" });
  await loadPresentationPhotos(tabletPage);
  await verifyRetailPresentation(tabletPage);
  await tabletPage.evaluate(() => window.scrollTo(0, 0));
  await tabletPage.screenshot({ path: "artifacts/home-tablet-768.png", fullPage: true });
  await tablet.close();
  console.log("PASS: 768px tablet photo integrity, navigation and horizontal-overflow checks.");
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const desktopPage = activePage = await desktop.newPage();
  await desktopPage.goto(baseUrl, { waitUntil: "networkidle" });
  await loadPresentationPhotos(desktopPage);
  await verifyRetailPresentation(desktopPage);
  await desktopPage.evaluate(() => window.scrollTo(0, 0));
  await desktopPage.screenshot({ path: "artifacts/home-desktop-1440.png", fullPage: true });
  // Validate only published articles as public pages; intentionally retired posts must return 404.
  const blogFiles = (await readdir("content/blog")).filter((file) => file.endsWith(".mdx"));
  const publishedBlogPaths = [];
  const retiredBlogPaths = [];
  for (const file of blogFiles) {
    const source = await readFile(`content/blog/${file}`, "utf8");
    const path = "/blog/" + file.slice(0, -4);
    if (/^published:\s*false\s*$/m.test(source)) retiredBlogPaths.push(path);
    else publishedBlogPaths.push(path);
  }
  const publicPaths = ["/", "/productos", "/marcas", "/nosotros", "/salon-pro", "/blog", ...publishedBlogPaths];
  const productLinks = new Set();
  for (const path of publicPaths) {
    const response = await desktopPage.goto(baseUrl + path, { waitUntil: "networkidle" });
    assertPublicPage({ status: response.status(), headings: await desktopPage.locator("h1").allTextContents(), body: await desktopPage.locator("body").innerText() }, path);
    for (const href of await desktopPage.locator('a[href^="/productos/"]').evaluateAll(es => es.map(e => e.getAttribute("href")))) if (new URL(href, baseUrl).pathname !== "/productos/") productLinks.add(href);
  }
  for (const path of retiredBlogPaths) {
    const response = await desktopPage.goto(baseUrl + path, { waitUntil: "networkidle" });
    assert.equal(response.status(), 404, `${path}: expected retired article to return 404`);
  }
  for (const href of productLinks) {
    const response = await desktopPage.goto(baseUrl + href, { waitUntil: "networkidle" });
    assertPublicPage({ status: response.status(), headings: await desktopPage.locator("h1").allTextContents(), body: await desktopPage.locator("body").innerText() }, href);
  }
  console.log("PASS: published blog/core pages are public, retired blog URLs return 404, and product links have valid rendered content.");
  await desktop.close();
  console.log("PASS: retail section order, original packages intact and desktop presentation at 1440px.");
  assert.equal(paymentRequests, 0);
  assert.equal(shippingRequests, 0);
  assert.equal(cartWriteRequests, 0);
} catch (error) {
  await activePage?.screenshot({ path: "artifacts/failure-mobile.png", fullPage: true }).catch(() => {});
  throw error;
} finally {
  await writeFile(swFile, realWorker);
  await browser.close();
  await new Promise((resolve) => backend.close(resolve));
}
