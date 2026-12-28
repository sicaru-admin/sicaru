import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const fixture = {
  id: "prod_fixture",
  handle: "xiomara-shampoo-platinum-250ml",
  title: "XIOMARA Shampoo Platinum 250 ml",
  description: "Shampoo de prueba",
  variants: [{ id: "variant_fixture", title: "250 ml" }],
};
const compile = (name, getProductByHandle) => {
  const relative = new URL(`../src/app/${name}`, import.meta.url);
  const javascript = ts.transpileModule(readFileSync(relative, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(javascript, {
    exports,
    require(name) {
      if (name === "@/lib/data/products") return { getProductByHandle };
      if (name === "@/lib/catalog-mode") return { CATALOG_MODE: true };
      if (name === "react") return { cache: (read) => read };
      if (name === "next/navigation") return { notFound: () => { throw new Error("fixture 404"); } };
      return {};
    },
  });
  return exports;
};

test("catalog search resolves to the catalog canonical", () => {
  const { metadata } = compile("(shop)/productos/page.tsx");
  assert.equal(metadata.alternates.canonical, "/productos");
});

test("a product and its selected variant use the handle from Store API", async () => {
  for (const handle of [fixture.handle, "kuul-color-system-90ml", "kuul-cure-me-reconstructor-1l", "kuul-cure-me-reconstructor-1kg"]) {
    const { generateMetadata } = compile("(shop)/productos/[handle]/page.tsx", async requested => {
      assert.equal(requested, handle);
      return { ...fixture, handle };
    });
    for (const searchParams of [{}, { variant: "variant_fixture", utm_source: "example" }]) {
      const meta = await generateMetadata({ params: Promise.resolve({ handle }), searchParams: Promise.resolve(searchParams) });
      assert.equal(meta.alternates.canonical, `/productos/${handle}`);
      assert.equal(meta.openGraph.url, meta.alternates.canonical);
      assert.equal(meta.title, fixture.title);
      assert.equal(meta.description, fixture.description);
      assert.equal(meta.other, undefined);
    }
  }
});

test("metadata and rendering use notFound for confirmed absence", async () => {
  const route = compile("(shop)/productos/[handle]/page.tsx", async () => null);
  const params = { params: Promise.resolve({ handle: fixture.handle }) };
  await assert.rejects(route.generateMetadata(params), /fixture 404/);
  await assert.rejects(route.default(params), /fixture 404/);
});

test("Store API failure never becomes notFound or gets an invented canonical", async () => {
  const load = async () => { throw new Error("isolated fixture unavailable"); };
  const route = compile("(shop)/productos/[handle]/page.tsx", load);
  const params = { params: Promise.resolve({ handle: fixture.handle }) };
  assert.equal((await route.generateMetadata(params)).alternates, undefined);
  await assert.rejects(route.default(params), /isolated fixture unavailable/);
});
