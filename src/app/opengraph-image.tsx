import { ImageResponse } from "next/og";

export const alt = "Esgrimarket — equipamiento de esgrima";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Imagen de vista previa para cuando el link se pega en WhatsApp.
 *
 * Es el canal por el que va a circular el sitio: un link sin imagen en un
 * grupo pasa desapercibido, uno con imagen se toca. Lleva los colores del
 * álbum a mano porque acá no llegan las variables de globals.css.
 */
export default function Imagen() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 80px",
          background: "#08814f",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", width: 540 }}>
          <div style={{ fontSize: 92, fontWeight: 700, WebkitTextStroke: "4px #ffffff" }}>
            Esgrimarket
          </div>
          <div style={{ fontSize: 40, lineHeight: 1.25, marginTop: 12 }}>
            Equipamiento de esgrima nuevo y usado en Argentina
          </div>
        </div>

        <div style={{ display: "flex" }}>
          <div
            style={{
              width: 250,
              height: 340,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#ffffff",
              borderRadius: 28,
              transform: "rotate(-5deg)",
            }}
          >
            <svg width="180" height="180" viewBox="0 0 32 32" fill="none"
                 stroke="#0b2418" strokeLinecap="round">
              <path d="M6.5 27.5 L25.5 6.5" strokeWidth="1.7" />
              <path d="M25.5 27.5 L6.5 6.5" strokeWidth="1.7" />
              <circle cx="11" cy="22.6" r="2.7" strokeWidth="1.4" />
              <circle cx="21" cy="22.6" r="2.7" strokeWidth="1.4" />
            </svg>
          </div>
          <div
            style={{
              width: 170,
              height: 340,
              marginLeft: 28,
              background: "#056039",
              border: "6px dashed #7fd8ab",
              borderRadius: 28,
            }}
          />
        </div>
      </div>
    ),
    size,
  );
}
