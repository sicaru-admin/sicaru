"use client";

import { useEffect } from "react";
import { STORE } from "@/lib/constants/store";
import { parseWhatsAppClick } from "@/lib/whatsapp-measurement";

export function WhatsAppClicks() {
  useEffect(() => {
    function record(event: MouseEvent) {
      if (!event.isTrusted || event.defaultPrevented ||
          !(event.target instanceof Element)) return;

      const link = event.target.closest<HTMLAnchorElement>("a[data-wa-source]");
      if (!link) return;

      const destination = new URL(link.href);
      if (destination.origin !== "https://wa.me" ||
          destination.pathname !== "/" + STORE.whatsapp) return;

      const fromSearch = new URLSearchParams(location.search).get("desde") === "busqueda";
      const source = link.dataset.waSource === "ficha" && fromSearch
        ? "busqueda" : link.dataset.waSource;
      const variants = (link.dataset.waVariants || "").split(",").filter(Boolean);
      const payload = { source, product: link.dataset.waProduct || null, variants };
      if (!parseWhatsAppClick(payload)) return;

      void fetch("/api/consulta-whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      }).catch(() => {});
    }

    document.addEventListener("click", record);
    return () => document.removeEventListener("click", record);
  }, []);

  return null;
}
