import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
function compile(file, context) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  vm.runInNewContext(outputText, { exports, ...context });
  return exports;
}

const measurement = compile("../src/lib/whatsapp-measurement.ts", {});
const official = "https://www.sicarubeauty.com";
const click = { source: "ficha", product: "kuul-cure-me-reconstructor-1l", variants: ["variant_PUBLIC1"] };

function harness(env) {
  const saved = [];
  const { POST } = compile("../src/app/api/consulta-whatsapp/route.ts", {
    require(specifier) {
      assert.equal(specifier, "@/lib/whatsapp-measurement");
      // Model the shared module using the request deployment environment.
      return {
        ...measurement,
        isWhatsAppMeasurementEnabled: () => measurement.isWhatsAppMeasurementEnabled(env),
      };
    },
    process: { env }, Response, TextDecoder,
    console: { info: (value) => saved.push(JSON.parse(value)) },
  });
  return { saved, request: (body = click, origin = official, host = "www.sicarubeauty.com") =>
    POST(new Request(official + "/api/consulta-whatsapp", {
      method: "POST", headers: { "Content-Type": "application/json", origin, host },
      body: JSON.stringify(body),
    })) };
}

test("production has no telemetry by default, including when a local flag is set", async () => {
  const route = harness({ VERCEL_ENV: "production", WHATSAPP_MEASUREMENT_LOCAL: "1" });
  assert.equal((await route.request()).status, 404);
  assert.deepEqual(route.saved, []);
});

test("explicit production activation only accepts the canonical HTTPS site", async () => {
  const route = harness({ VERCEL_ENV: "production", WHATSAPP_MEASUREMENT_ENABLED: "1" });
  const untrusted = await route.request(click, "https://unrelated.example", "unrelated.example");
  assert.equal(untrusted.status, 403);
  const accepted = await route.request();
  assert.equal(accepted.status, 204);
  assert.equal(accepted.headers.get("cache-control"), "no-store");
  assert.equal(route.saved.length, 1);
  const [{ day, ...event }] = route.saved;
  assert.match(day, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(event, { type: "whatsapp_click", ...click });
});

test("unknown fields and oversized requests never generate a log", async () => {
  const route = harness({ VERCEL_ENV: "production", WHATSAPP_MEASUREMENT_ENABLED: "1" });
  assert.equal((await route.request({ ...click, message: "dato privado ficticio" })).status, 400);
  assert.equal((await route.request({ ...click, product: "x".repeat(2100) })).status, 413);
  assert.deepEqual(route.saved, []);
});

test("protected preview keeps its existing origin checks, separate from production", async () => {
  const route = harness({ VERCEL_ENV: "preview" });
  assert.equal((await route.request(click, "https://preview.example", "preview.example")).status, 204);
  assert.equal((await route.request(click, official, "preview.example")).status, 403);
});
