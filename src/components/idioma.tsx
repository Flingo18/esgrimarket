"use client";

import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useMemo, useTransition } from "react";

import { type Textos, TEXTOS } from "@/lib/desafios/textos";
import { TEXTOS_EN } from "@/lib/desafios/textos-en";
import { COOKIE_IDIOMA, crearTx, type Diccionario, type Idioma, IDIOMAS, type Tx, txEs } from "@/lib/idioma/idioma";

const Contexto = createContext<Tx>(txEs);

/** El diccionario baja solo a quien eligió inglés: en castellano llega null. */
export function ProveedorIdioma({ idioma, dic, children }: { idioma: Idioma; dic: Diccionario | null; children: ReactNode }) {
  const tx = useMemo(() => crearTx(idioma, dic), [idioma, dic]);
  return <Contexto.Provider value={tx}>{children}</Contexto.Provider>;
}

export const useTx = (): Tx => useContext(Contexto);

/** Los textos de los desafíos en el idioma elegido. */
export const useTextos = (): Textos => (useTx().idioma === "en" ? TEXTOS_EN : TEXTOS);

/** Traduce un texto suelto donde no se puede usar el hook, como un `loading`. */
export function Txt({ children }: { children: string }) {
  return <>{useTx()(children)}</>;
}

const NOMBRE = { es: "Español", en: "English" } as const;

const recordar = (i: Idioma) => {
  document.cookie = `${COOKIE_IDIOMA}=${i}; path=/; max-age=31536000; samesite=lax`;
};

/** Guarda la elección un año y vuelve a pedir la página en ese idioma. */
function useCambiarIdioma() {
  const { idioma } = useTx();
  const router = useRouter();
  const [cambiando, empezar] = useTransition();
  const elegir = (i: Idioma) => {
    if (i === idioma) return;
    recordar(i);
    empezar(() => router.refresh());
  };
  return { idioma, cambiando, elegir };
}

/** ES / EN, los dos a la vista. */
export function SelectorIdioma() {
  const { idioma, cambiando, elegir } = useCambiarIdioma();
  return (
    <div role="group" aria-label="Idioma / Language" className={`flex shrink-0 rounded-full bg-album-hondo p-0.5 ${cambiando ? "opacity-60" : ""}`}>
      {IDIOMAS.map((i) => (
        <button
          key={i}
          type="button"
          lang={i}
          title={NOMBRE[i]}
          aria-label={NOMBRE[i]}
          aria-pressed={i === idioma}
          onClick={() => elegir(i)}
          className={`min-h-9 min-w-9 rounded-full px-2 text-sm font-bold uppercase ${i === idioma ? "bg-white text-tinta" : "text-white hover:underline"}`}
        >
          {i}
        </button>
      ))}
    </div>
  );
}

/** Un solo botón con el otro idioma, para donde no entran los dos. */
export function CambiarIdioma() {
  const { idioma, cambiando, elegir } = useCambiarIdioma();
  const otro: Idioma = idioma === "es" ? "en" : "es";
  return (
    <button
      type="button"
      lang={otro}
      aria-label={NOMBRE[otro]}
      onClick={() => elegir(otro)}
      className={`grid size-10 place-items-center rounded-full bg-album-hondo text-sm font-bold uppercase text-white ${cambiando ? "opacity-60" : ""}`}
    >
      {otro}
    </button>
  );
}
