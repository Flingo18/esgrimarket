import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";
import sharp from "sharp";

import { CARETA_EN_PIN, TRAZOS } from "@/components/logo";
import { agrupar } from "@/lib/agrupar";
import { paisDeZonas } from "@/lib/geo";
import { urlFoto } from "@/lib/fotos";
import { detalleDe, estadoDe, idiomaDe, linkCorto, precioDe, tituloLimpio } from "@/lib/instagram";
import { publicadas } from "@/lib/instagram-servidor";

/**
 * Los dos formatos. En la historia, Instagram tapa los bordes con sus botones:
 * por eso el contenido va corrido de arriba y de abajo.
 */
const FORMATOS = {
  posteo: { width: 1080, height: 1350, arriba: 56, abajo: 56, foto: { width: 920, height: 760 } },
  historia: { width: 1080, height: 1920, arriba: 250, abajo: 330, foto: { width: 920, height: 800 } },
};

// Los colores de la marca van a mano: acá no llegan las variables de globals.css.
const AZUL = "#1f2a6b";
const CORAL = "#ff8a5c";
const TINTA = "#12183a";

/**
 * La imagen de Instagram de un producto, para el posteo o para la historia.
 *
 * Se arma acá y no se manda la foto pelada porque Instagram rechaza las que
 * son muy altas o muy anchas, y sólo acepta JPEG. La foto entra completa, sin
 * recortar: un arma cortada al medio no se entiende.
 */
export async function placa(id: string, formato: keyof typeof FORMATOS): Promise<Response> {
  const { width, height, arriba, abajo, foto: FOTO } = FORMATOS[formato];
  const todas = await publicadas();
  const pais = paisDeZonas(todas.find((p) => p.id === id)?.zonas ?? []);
  const grupo = agrupar(todas.filter((p) => paisDeZonas(p.zonas) === pais)).find((g) => g.some((p) => p.id === id));
  const publicacion = grupo?.find((p) => p.id === id);
  if (!grupo || !publicacion) return new Response("No está publicado.", { status: 404 });

  const path = [...publicacion.fotos].sort((a, b) => a.orden - b.orden)[0].path;
  const [respuesta, black, bold] = await Promise.all([
    fetch(urlFoto(path)),
    readFile(join(process.cwd(), "assets/fuentes/Nunito-Black.ttf")),
    readFile(join(process.cwd(), "assets/fuentes/Nunito-Bold.ttf")),
  ]);
  if (!respuesta.ok) return new Response("No se pudo leer la foto.", { status: 502 });

  // `rotate()` aplica la orientación del celular, que después se pierde.
  const foto = await sharp(Buffer.from(await respuesta.arrayBuffer()))
    .rotate()
    .resize({ ...FOTO, fit: "contain", background: "#ffffff" })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 90 })
    .toBuffer();

  const tx = idiomaDe(publicacion);
  const titulo = tituloLimpio(publicacion.titulo, tx);
  const detalle = [estadoDe(publicacion), detalleDe(grupo)].filter(Boolean).join(" · ");

  const imagen = new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          padding: `${arriba}px 60px ${abajo}px`, background: AZUL, color: "#ffffff", fontFamily: "Nunito", fontWeight: 700,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 52, fontWeight: 900, letterSpacing: -1 }}>
          <svg width="76" height="76" viewBox="0 0 64 64">
            <path d={TRAZOS.pin} fill={CORAL} />
            <g transform={CARETA_EN_PIN}>
              <path d={TRAZOS.babera} fill="#fff" />
              <path d={TRAZOS.careta} fill="#fff" />
              <path d={TRAZOS.cara} fill={CORAL} />
              <path d={TRAZOS.malla} fill="none" stroke="#fff" strokeWidth="2.4" />
            </g>
          </svg>
          Esgrimarket
        </div>

        <div style={{ display: "flex", marginTop: 36, padding: 20, background: "#ffffff", borderRadius: 40 }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={`data:image/jpeg;base64,${foto.toString("base64")}`} {...FOTO} style={{ borderRadius: 24 }} />
        </div>

        <div
          style={{
            display: "block", marginTop: 32, lineClamp: 2, lineHeight: 1.05, letterSpacing: -1,
            fontSize: titulo.length > 26 ? 56 : 70, fontWeight: 900,
          }}
        >
          {titulo}
        </div>
        <div style={{ display: "block", marginTop: 10, fontSize: 34, lineClamp: 1 }}>{detalle}</div>

        <div style={{ display: "flex", marginTop: "auto", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex", padding: "12px 36px", borderRadius: 999, background: CORAL, color: TINTA,
              fontSize: 54, fontWeight: 900,
            }}
          >
            {precioDe(grupo)}
          </div>
          {/* En la historia el link no se puede tocar: se pide por mensaje y
              n8n lo contesta desde la cuenta de ese país. */}
          {formato === "historia" ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontSize: 36, lineHeight: 1.2 }}>
              <div style={{ display: "flex" }}>{tx("Responder INFO")}</div>
              <div style={{ display: "flex" }}>{tx("para recibir el link")}</div>
            </div>
          ) : (
            <div style={{ display: "flex", fontSize: 30 }}>{linkCorto(id).replace("https://", "")}</div>
          )}
        </div>
      </div>
    ),
    {
      width,
      height,
      fonts: [
        { name: "Nunito", data: black, weight: 900 },
        { name: "Nunito", data: bold, weight: 700 },
      ],
    },
  );

  const jpg = await sharp(Buffer.from(await imagen.arrayBuffer())).jpeg({ quality: 90 }).toBuffer();
  return new Response(new Uint8Array(jpg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=300, s-maxage=300" },
  });
}
