const address = {
  street: "Calle 20 de Noviembre Norte 102",
  neighborhood: "Centro",
  city: "Cadereyta Jiménez",
  state: "Nuevo León",
  zip: "67480",
  country: "México",
} as const;
const fullAddress =
  `${address.street}, colonia ${address.neighborhood}, C.P. ${address.zip}, ${address.city}, ${address.state}, ${address.country}`;
const storeMapsQuery = `Sicarú, ${fullAddress}`;

export const STORE = {
  name: "Distribuidora Sicarú",
  address: { ...address, full: fullAddress },
  phone: "+52 828 113 6652",
  whatsapp: "528281136652",
  // No se publica correo electrónico hasta confirmar que SICARÚ controla ese buzón.
  hours: "Lunes a Sábado 9:00 - 19:00",
  // El enlace de Google Maps identifica el NEGOCIO por su Place ID, no por
  // coordenadas deducidas ni por la coincidencia aproximada de un domicilio.
  googleMapsPlaceUrl:
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(storeMapsQuery)}&query_place_id=ChIJwc6gTeXbYoYReSmhZYk0oMA`,
  googleMapsEmbedUrl:
    `https://maps.google.com/maps?q=${encodeURIComponent(storeMapsQuery)}&z=17&output=embed`,
} as const;
