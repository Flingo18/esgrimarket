import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import { Rubik } from "next/font/google";
import Script from "next/script";

import Link from "next/link";

import { ProveedorIdioma } from "@/components/idioma";
import { EN } from "@/lib/idioma/en";
import { Encabezado } from "@/components/encabezado";
import { jsonLd } from "@/lib/json-ld";

import "./globals.css";

const rubik = Rubik({
  variable: "--font-rubik",
  subsets: ["latin"],
});

const DESCRIPCION =
  "Comprá y vendé equipamiento de esgrima nuevo y usado en Argentina: " +
  "floretes, espadas, sables, caretas, chaquetillas y cables. Además, el calendario de " +
  "torneos de la FAE y la FECBA y el mapa de salas de todo el país.";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await traductor();
  return {
  title: {
    default: tx("Esgrimarket — Compra y venta de equipamiento de esgrima"),
    template: "%s · Esgrimarket",
  },
  description: tx(DESCRIPCION),
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  // El canonical NO va acá. Puesto en el layout lo heredaban todas las
  // páginas, así que el calendario, el mapa y las 28 fichas le declaraban a
  // Google ser una copia del inicio — y Google deja de indexar lo que se
  // declara duplicado. Cada página pone el suyo.
  openGraph: {
    type: "website",
    locale: tx.idioma === "en" ? "en_GB" : "es_AR",
    siteName: "Esgrimarket",
    title: tx("Esgrimarket — Equipamiento de esgrima"),
    description: tx(DESCRIPCION),
  },
  twitter: { card: "summary_large_image" },
  keywords: [
    "esgrima", "equipamiento de esgrima", "florete", "espada", "sable",
    "careta de esgrima", "chaquetilla eléctrica", "esgrima Argentina",
    "esgrima Buenos Aires", "esgrima Rosario", "esgrima Córdoba",
    "esgrima usada", "torneos de esgrima", "salas de esgrima",
  ],
};
}

const SITIO = process.env.NEXT_PUBLIC_SITE_URL ?? "https://esgrimarket.com.ar";

/**
 * Quién es este sitio, para Google.
 *
 * Sin esto, "Esgrimarket" es una palabra suelta en un título. Con esto es una
 * entidad con nombre, alcance y buscador propio — que es lo que hace que
 * buscar la marca traiga el sitio y no una lista de coincidencias parciales.
 */
const DATOS_DEL_SITIO = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITIO}/#organizacion`,
      name: "Esgrimarket",
      url: SITIO,
      description: DESCRIPCION,
      areaServed: { "@type": "Country", name: "Argentina" },
    },
    {
      "@type": "WebSite",
      "@id": `${SITIO}/#sitio`,
      url: SITIO,
      name: "Esgrimarket",
      inLanguage: "es-AR",
      publisher: { "@id": `${SITIO}/#organizacion` },
      // Habilita el buscador propio dentro del resultado de Google.
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${SITIO}/?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const tx = await traductor();
  return (
    <html lang={tx.idioma === "en" ? "en" : "es-AR"} className={`${rubik.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(DATOS_DEL_SITIO) }}
        />
        <ProveedorIdioma idioma={tx.idioma} dic={tx.idioma === "en" ? EN : null}>
        <Encabezado />
        {/* El aire antes del pie va adentro de main y no como margen del pie: las
            páginas que terminan en verde lo llevan hasta el borde. */}
        <main className="flex-1 pb-16 has-[>.hasta-el-pie]:pb-0">{children}</main>
        <footer className="border-t border-borde">
          <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-texto-suave space-y-2">
            <p>
              {tx("Esgrimarket — hecho para la comunidad de esgrima de Argentina. Los precios en pesos son de referencia, calculados al dólar blue.")}
            </p>
            <p>
              {tx("No tenemos relación con las federaciones ni con los clubes. El calendario y el mapa los carga y los corrige la comunidad: son una guía, y lo oficial siempre es lo que dice la federación que organiza.")}
            </p>
            <p>
              <Link href="/como-funciona" className="underline hover:text-texto">
                {tx("Cómo funciona")}
              </Link>
              {" · "}
              <Link href="/privacidad" className="underline hover:text-texto">
                {tx("Privacidad")}
              </Link>
              {" · "}
              <Link href="/mapa" className="underline hover:text-texto">
                {tx("Mapa de salas")}
              </Link>
            </p>
          </div>
        </footer>
        </ProveedorIdioma>

        {/* Microsoft Clarity: mapas de calor y grabación de sesiones.
            `afterInteractive` lo carga recién cuando la página ya responde,
            así no compite con el contenido por el ancho de banda.
            Ojo: esto pone cookies y graba lo que hace la gente en pantalla.
            La política de privacidad lo declara, y tiene que seguir
            declarándolo mientras esto esté acá. */}
        {/* Dos partes, y el orden importa.

            Primero la cola: el script de Clarity, apenas arranca, llama a
            `clarity(...)` como función. Si no existe, muere ahí y no llega a
            cargar su motor. Esta función guarda lo que le pidan hasta que el
            motor esté listo.

            Después el script, cargado por Next con su propio `src` en lugar
            del fragmento que Microsoft entrega, que se inserta a sí mismo
            buscando el primer <script> de la página. Eso no funcionaba acá:
            el fragmento viaja dentro de los datos de React y se ejecuta
            después de la hidratación, cuando el DOM ya no es el que espera.
            Estuvo puesto meses sin registrar una sola visita. */}
        <Script id="clarity-cola" strategy="afterInteractive">
          {`window.clarity = window.clarity || function () {
              (window.clarity.q = window.clarity.q || []).push(arguments);
            };`}
        </Script>
        <Script
          id="clarity"
          strategy="afterInteractive"
          src="https://www.clarity.ms/tag/z06cb9kfh0"
        />
      </body>
    </html>
  );
}
