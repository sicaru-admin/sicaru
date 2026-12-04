import type { Metadata } from "next";
import Image from "next/image";
import { MapPin, Clock, MessageCircle } from "lucide-react";

import { STORE } from "@/lib/constants/store";
import ContactFormClient from "@/components/contact/ContactFormClient";

export const metadata: Metadata = {
  title: "Contáctanos — Distribuidora Sicarú",
  description:
    "Ponte en contacto con Distribuidora Sicarú. Estamos para ayudarte con tus preguntas sobre productos, pedidos, precios de mayoreo y más.",
};

export default function ContactoPage() {
  return (
    <>
      {/* ── Hero ── */}
      <section className="relative bg-gradient-to-br from-sicaru-purple-700 to-sicaru-purple-500 py-16 text-white overflow-hidden">
        <Image
          src="/images/hero-mujer-salon-morado.jpg"
          alt="Mujer sonriente con cabello rizado en salón de belleza Sicarú con pared morada"
          fill
          className="object-cover opacity-25"
          priority
          sizes="100vw"
        />
        <div className="relative z-10 mx-auto max-w-7xl px-4 text-center">
          <h1 className="font-heading text-3xl font-bold md:text-5xl">
            Contáctanos
          </h1>
          <p className="mt-4 text-lg text-white/80">
            Estamos para ayudarte. Escríbenos y te respondemos a la brevedad.
          </p>
        </div>
      </section>

      {/* ── Form + Store Info ── */}
      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-8 lg:grid-cols-5">
          {/* Left — Contact Form */}
          <div className="lg:col-span-3">
            <ContactFormClient />
          </div>

          {/* Right — Store Information */}
          <div className="lg:col-span-2">
            <div className="rounded-xl border border-gray-200 bg-white p-8">
              <h2 className="text-lg font-bold text-sicaru-purple-900">
                Información de la Tienda
              </h2>

              <div className="mt-6 space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-sicaru-purple-600" />
                  <span className="text-sm text-gray-700">
                    {STORE.address.full}
                  </span>
                </div>

                <div className="flex items-start gap-3">
                  <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-sicaru-purple-600" aria-hidden="true" />
                  <a
                    href={`https://wa.me/${STORE.whatsapp}`} data-wa-source="contacto"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-sicaru-purple-600 underline hover:text-sicaru-purple-800"
                  >
                    {STORE.phone} · WhatsApp
                  </a>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-sicaru-purple-600" />
                  <span className="text-sm text-gray-700">{STORE.hours}</span>
                </div>
              </div>

              {/* Google Maps Embed */}
              <div className="mt-6 overflow-hidden rounded-xl">
                <iframe
                  src={STORE.googleMapsEmbedUrl}
                  width="100%"
                  height="250"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title="Mapa de la ubicación de Distribuidora Sicarú en Calle 20 de Noviembre Norte 102"
                />
              </div>
              <a
                href={STORE.googleMapsPlaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-sicaru-purple-600 underline underline-offset-4 hover:text-sicaru-purple-800"
              >
                Ver ubicación de SICARÚ en Google Maps
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── WhatsApp CTA ── */}
      <section className="bg-[#25D366] py-10 text-white">
        <div className="mx-auto max-w-7xl px-4 text-center">
          <MessageCircle className="mx-auto mb-3 h-10 w-10" />
          <h2 className="font-heading text-2xl font-bold md:text-3xl">
            ¿Prefieres WhatsApp?
          </h2>
          <p className="mt-2 text-white/90">
                  Escríbenos para consultar productos, disponibilidad, precio y envío por DHL.
          </p>
          <a
            href="https://wa.me/528281136652" data-wa-source="contacto"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-block rounded-full bg-white px-8 py-3 font-semibold text-[#25D366] transition-colors hover:bg-white/90"
          >
            Abrir WhatsApp
          </a>
        </div>
      </section>
    </>
  );
}
