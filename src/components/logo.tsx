/** El dibujo del logo, compartido con los marcadores del mapa. Va en 64 × 64. */
export const TRAZOS = {
  pin: "M32 2C17 2 6 13 6 27.5C6 43 20 52 32 63C44 52 58 43 58 27.5C58 13 47 2 32 2Z",
  babera: "M13 34L6 50C12 58 22 62 32 62S52 58 58 50L51 34Z",
  careta: "M32 2C18 2 10 11 10 24C10 38 19 49 32 49S54 38 54 24C54 11 46 2 32 2Z",
  cara: "M32 7C43 7 49 14 49 24.5C49 35 42 44 32 44S15 35 15 24.5C15 14 21 7 32 7Z",
  malla: "M22 8V42M32 5V46M42 8V42M14 17H50M12.5 26H51.5M16 35H48",
};

/** Dónde va la careta adentro del pin. */
export const CARETA_EN_PIN = "translate(10.5 6) scale(.67)";

/**
 * Punto de encuentro: un pin de mapa con un esgrimista con la careta puesta.
 *
 * Va como SVG en línea y no como imagen: escala sin verse borroso, toma los
 * colores del sitio y no agrega un pedido más a la carga de la página.
 */
export function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d={TRAZOS.pin} fill="var(--coral)" />
      <g transform={CARETA_EN_PIN} fill="#fff">
        <path d={TRAZOS.babera} />
        <path d={TRAZOS.careta} />
        <path d={TRAZOS.cara} fill="var(--coral)" />
        <path d={TRAZOS.malla} fill="none" stroke="#fff" strokeWidth="2.4" />
      </g>
    </svg>
  );
}
