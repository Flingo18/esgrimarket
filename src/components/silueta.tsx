import type { Pieza } from "@/lib/agrupar";

/**
 * El contorno impreso en el hueco del álbum, para que quien recién empieza
 * sepa qué es una chaqueta de esgrima sin haber visto una.
 */
const TRAZOS: Record<Pieza["tipo"], React.ReactNode> = {
  guantes: (
    <>
      <path d="M44 110 38 78c-4-8-13-17-18-25-3-6 5-11 10-6l12 14-5-35c-1-8 9-10 11-2l6 28 0-34c0-8 11-8 11 0l1 34 6-30c2-8 12-6 11 2l-4 33 7-18c3-7 12-4 10 3-4 15-7 27-12 38l-2 30z" />
      <path d="M40 90h43" />
    </>
  ),
  careta: (
    <>
      <path d="M26 66C22 32 38 12 60 12s38 20 34 54c-2 14-14 22-34 22S28 80 26 66z" />
      <path d="M30 78c2 16 12 28 30 32 18-4 28-16 30-32" />
      <path d="M34 34h52M28 50h64M30 66h60M46 16v69M60 12v76M74 16v69" strokeWidth="1.75" />
    </>
  ),
  chaqueta: (
    <>
      <path d="M46 16c8 5 20 5 28 0l18 8 16 48-14 5-9-24 2 45c-8 5-17 6-27 14-10-8-19-9-27-14l2-45-9 24-14-5 16-48z" />
      <path d="M46 16l2-7h24l2 7M70 19c5 24 6 50 3 84" />
    </>
  ),
  pantalon: (
    <>
      <path d="M36 12h48l8 88-20 8-12-54-12 54-20-8z" />
      <path d="M35 24h50M29 90l21 8M91 90l-21 8M60 24v30" />
    </>
  ),
  completa: (
    <>
      <path d="M108 12 46 74" />
      <path d="M32 62c4-9 14-9 20 -2l8 8c7 6 7 16-2 20z" />
      <path d="M43 77 20 100M40 74 17 97c-3 4 2 9 6 6l23-23" />
      <circle cx="108" cy="12" r="2.5" />
    </>
  ),
};

export function Silueta({ tipo, className }: { tipo: Pieza["tipo"]; className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {TRAZOS[tipo]}
    </svg>
  );
}
