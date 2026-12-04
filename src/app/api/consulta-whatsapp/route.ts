import { isWhatsAppMeasurementEnabled, parseWhatsAppClick } from "@/lib/whatsapp-measurement";

const maxBytes = 2048;

export async function POST(request: Request) {
  if (!isWhatsAppMeasurementEnabled()) {
    return new Response(null, { status: 404 });
  }
  const environment = process.env.VERCEL_ENV;
  const host = request.headers.get("host");
  const expectedOrigin = environment === "production"
    ? "https://www.sicarubeauty.com"
    : host && `${environment === "preview" ? "https" : "http"}://${host}`;
  if (!expectedOrigin || request.headers.get("origin") !== expectedOrigin) {
    return new Response(null, { status: 403 });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json") || !request.body) {
    return new Response(null, { status: 415 });
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let body = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    body += decoder.decode();

    const click = parseWhatsAppClick(JSON.parse(body));
    if (!click) return new Response(null, { status: 400 });

    // Reuse existing runtime logs. Keep only allow-listed public references.
    console.info(JSON.stringify({ ...click, day: new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Monterrey",
    }).format(Date.now()) }));
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 400 });
  } finally {
    reader.releaseLock();
  }
}
