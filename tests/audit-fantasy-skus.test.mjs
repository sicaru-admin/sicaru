import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { reconcile } from "../scripts/audit-fantasy-skus.mjs";

const complete = (products) => ({
  products,
  coverage: {
    source: "medusa-admin",
    export_confirmed_complete: true,
    archived_included: true,
    states: ["published","draft","proposed","rejected","archived"],
    pages: [{offset:0,limit:100,count:products.length,received:products.length}]
  }
});

const p = (id="p1",variant="v1",sku="17133") => ({
  id,handle:"gel-rubber",status:"draft",
  categories:[{id:"cat_1",name:"Uñas profesionales",handle:"unas-profesionales"}],
  variants:[{id:variant,sku}]
});

test("sin cobertura certificada no declara SKU ausente", () => {
  const result = reconcile({ products:[], snapshot_complete:true });
  assert.equal(result.coverage.complete,false);
  assert.equal(result.rows[0].disposition,"INDETERMINADO_EXPORTACION_NO_ACREDITADA");
  assert.equal(result.can_propose_creation,false);
});
test("cobertura acreditada permite solamente constatar ausencia", () => {
  const result=reconcile(complete([]));
  assert.equal(result.coverage.complete,true);
  assert.equal(result.rows[0].disposition,"SIN_COINCIDENCIAS_EN_EXPORTACION_ACREDITADA");
  assert.equal(result.can_propose_creation,false);
});
test("coincidencia única incluye ID y categoría sin autorizar actualización", () => {
  const result=reconcile(complete([p()]));
  assert.equal(result.rows[0].disposition,"REVISAR_IDENTIDAD_EXISTENTE");
  assert.equal(result.rows[0].matches[0].categories[0].id,"cat_1");
  assert.equal(result.writes_performed,false);
});
test("registro repetido de misma variante no cuenta como duplicado", () => {
  const result=reconcile(complete([p(),p()]));
  assert.equal(result.rows[0].disposition,"REVISAR_IDENTIDAD_EXISTENTE");
  assert.equal(result.rows[0].matches.length,1);
});
test("dos variantes distintas con mismo SKU quedan bloqueadas", () => {
  const result=reconcile(complete([p(),p("p2","v2")]));
  assert.equal(result.rows[0].disposition,"BLOQUEAR_COINCIDENCIAS_MULTIPLES");
});
test("coincidencia sin IDs o categorías se bloquea", () => {
  const broken=p();delete broken.variants[0].id;delete broken.categories;
  const result=reconcile(complete([broken]));
  assert.equal(result.rows[0].disposition,"BLOQUEAR_IDENTIDAD_INCOMPLETA");
});
test("páginas con hueco no acreditan completitud", () => {
  const snapshot=complete([p()]);
  snapshot.coverage.pages=[{offset:1,limit:100,count:1,received:1}];
  const result=reconcile(snapshot);
  assert.equal(result.coverage.complete,false);
});
test("exportación sin variants[] no declara ausencia", () => {
  const result=reconcile(complete([{id:"p1"}]));
  assert.equal(result.faults.length,1);
  assert.equal(result.rows[0].disposition,"INDETERMINADO_EXPORTACION_NO_ACREDITADA");
});
test("SKU se mantiene como cadena exacta", () => {
  const result=reconcile(complete([p("p1","v1","017133")]));
  assert.equal(result.rows[0].disposition,"SIN_COINCIDENCIAS_EN_EXPORTACION_ACREDITADA");
});


function postgres(products) {
  const snapshot = complete(products);
  return {
    ...snapshot,
    session: { ro: "on", isolation: "repeatable read", tls: true },
    coverage: {
      ...snapshot.coverage, source: "medusa-postgres-read-only", hidden_included: true,
      transaction_read_only: true, isolation: "repeatable read",
      variant_count: products.flatMap((product) => product.variants).length,
    },
  };
}

test("la exportación PostgreSQL incluye coincidencias borradas y de canal oculto", () => {
  const archived = { ...p(), deleted_at: "2026-11-01T00:00:00.000Z", visibility: "soft_deleted" };
  const hidden = { ...p("p2", "v2", "17141"), status: "published", visibility: "published_without_channel" };
  const result = reconcile(postgres([archived, hidden]));
  assert.equal(result.coverage.complete, true);
  assert.equal(result.rows[0].matches[0].product_deleted_at, archived.deleted_at);
  assert.equal(result.rows[1].matches[0].visibility, "published_without_channel");
  assert.equal(result.rows[0].disposition, "REVISAR_IDENTIDAD_EXISTENTE");
});

test("un total incompleto, un duplicado físico o una sesión insegura no prueban ausencia", () => {
  const inputs = [postgres([p()]), postgres([p(), p()]), postgres([]), postgres([])];
  inputs[0].coverage.variant_count += 1;
  inputs[2].session.tls = false;
  inputs[3].coverage.hidden_included = false;
  for (const snapshot of inputs) {
    const result = reconcile(snapshot);
    assert.equal(result.coverage.complete, false);
    assert.equal(result.rows[1].disposition, "INDETERMINADO_EXPORTACION_NO_ACREDITADA");
  }
});

test("un SKU objetivo con espacios exige conciliación y conserva los ceros de otros SKU", () => {
  const result = reconcile(postgres([p("p1", "v1", "17133 "), p("p2", "v2", "017133")]));
  assert.equal(result.faults.length, 1);
  assert.equal(result.rows[0].matches.length, 0);
  assert.equal(result.rows[0].disposition, "INDETERMINADO_EXPORTACION_NO_ACREDITADA");
});


test("la ejecución por terminal devuelve error ante una exportación incompleta", () => {
  const folder = mkdtempSync(join(tmpdir(), "fantasy-export-"));
  const file = join(folder, "incomplete.json");
  try {
    writeFileSync(file, JSON.stringify({ products: [] }));
    const script = fileURLToPath(new URL("../scripts/audit-fantasy-skus.mjs", import.meta.url));
    const result = spawnSync(process.execPath, [script, file], { encoding: "utf8" });
    assert.equal(result.status, 1, result.stderr);
    assert.equal(JSON.parse(result.stdout).rows[0].disposition, "INDETERMINADO_EXPORTACION_NO_ACREDITADA");
  } finally {
    rmSync(folder, { recursive: true });
  }
});
