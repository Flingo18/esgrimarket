"use client";

import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useMemo, useTransition } from "react";

import type { Textos } from "@/lib/desafios/textos";
import { TEXTOS_POR_IDIOMA } from "@/lib/desafios/textos-por-idioma";
import { COOKIE_IDIOMA, crearTx, type Diccionario, type Idioma, IDIOMAS, type Tx, txEs } from "@/lib/idioma/idioma";

const Contexto = createContext<Tx>(txEs);

/** El diccionario baja solo a quien eligió otro idioma: en castellano llega null. */
export function ProveedorIdioma({ idioma, dic, children }: { idioma: Idioma; dic: Diccionario | null; children: ReactNode }) {
  const tx = useMemo(() => crearTx(idioma, dic), [idioma, dic]);
  return <Contexto.Provider value={tx}>{children}</Contexto.Provider>;
}

export const useTx = (): Tx => useContext(Contexto);

/** Los textos de los desafíos en el idioma elegido. */
export const useTextos = (): Textos => TEXTOS_POR_IDIOMA[useTx().idioma];

/** Traduce un texto suelto donde no se puede usar el hook, como un `loading`. */
export function Txt({ children }: { children: string }) {
  return <>{useTx()(children)}</>;
}

const NOMBRE = { es: "Español", en: "English", pt: "Português" } as const;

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

/** ES / EN / PT, todos a la vista. */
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

/** El mismo selector en un desplegable, para donde no entran los tres botones. */
export function DesplegableIdioma() {
  const { idioma, cambiando, elegir } = useCambiarIdioma();
  return (
    <span className={`relative grid size-10 place-items-center rounded-full bg-album-hondo text-sm font-bold uppercase text-white has-focus-visible:outline-2 ${cambiando ? "opacity-60" : ""}`}>
      <span aria-hidden>{idioma}</span>
      {/* Invisible y encima: el celular abre su propia lista, con los nombres enteros. */}
      <select
        aria-label="Idioma / Language"
        value={idioma}
        onChange={(e) => elegir(e.target.value as Idioma)}
        className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
      >
        {IDIOMAS.map((i) => (
          <option key={i} value={i} lang={i} className="text-black">
            {NOMBRE[i]}
          </option>
        ))}
      </select>
    </span>
  );
}
