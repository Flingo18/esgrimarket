"use client";

import Link from "next/link";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

import { buscarSalas, type SalaBuscable, salasDe } from "@/lib/desafios/buscar-salas";
import { useTextos, useTx } from "@/components/idioma";
import { ZONAS, ZONAS_AMBA, ZONAS_PROVINCIAS, type ZonaId } from "@/lib/geo";
import { LISTA_PAISES, nombrePais } from "@/lib/paises";

const CONTROL = "papel min-h-12 w-full min-w-0 rounded-xl border border-borde px-3.5 text-base";

/**
 * Se elige país y provincia, se escribe y la lista se achica. El país y la
 * provincia solo filtran: no se guardan, porque ya los tiene la sala.
 * Manda el id en el campo oculto `sala`:
 * vacío es "sin sala", y un texto que no se eligió de la lista no deja enviar,
 * para que nadie quede registrado sin sala creyendo que la puso.
 */
export function BuscadorSala({ salas, inicial }: { salas: SalaBuscable[]; inicial?: string | null }) {
  const tx = useTx();
  const t = useTextos().desafios.registro;
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const [elegida, setElegida] = useState(() => salas.find((s) => s.id === inicial) ?? null);
  const [pais, setPais] = useState(elegida?.pais ?? "AR");
  const [provincia, setProvincia] = useState(elegida?.provincia ?? "");
  const [texto, setTexto] = useState(elegida?.nombre ?? "");
  const [abierta, setAbierta] = useState(false);
  const [activa, setActiva] = useState(-1);

  // Con una sala ya elegida, al abrir se ven todas y no solo esa.
  const delLugar = salasDe(salas, pais, provincia);
  const encontradas = buscarSalas(delLugar, elegida ? "" : texto);
  const lugar = provincia ? tx(ZONAS[provincia as ZonaId].label) : tx(nombrePais(pais));
  const sinElegir = !elegida && texto.trim() !== "";

  useEffect(() => {
    input.current?.setCustomValidity(sinElegir ? t.salaSinElegir : "");
  }, [sinElegir, t.salaSinElegir]);

  useEffect(() => {
    if (abierta && activa >= 0) lista.current?.children[activa]?.scrollIntoView({ block: "nearest" });
  }, [abierta, activa]);

  function elegir(s: SalaBuscable) {
    setElegida(s);
    setTexto(s.nombre);
    setAbierta(false);
    setActiva(-1);
  }

  /** Si la sala elegida no es de ahí, se saca: si no, quedaría guardada sin que se note. */
  function mudar(p: string, prov: string) {
    setPais(p);
    setProvincia(prov);
    setActiva(-1);
    if (elegida && salasDe([elegida], p, prov).length === 0) {
      setElegida(null);
      setTexto("");
    }
  }

  function limpiar() {
    setElegida(null);
    setTexto("");
    setActiva(-1);
    input.current?.focus();
  }

  function tecla(e: KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAbierta(true);
      if (encontradas.length === 0) return;
      const paso = e.key === "ArrowDown" ? 1 : -1;
      setActiva((a) => (a < 0 ? (paso > 0 ? 0 : encontradas.length - 1) : (a + paso + encontradas.length) % encontradas.length));
    } else if (e.key === "Enter" && abierta) {
      // Con la lista abierta, Enter elige: no envía el formulario.
      e.preventDefault();
      const s = encontradas[activa] ?? (encontradas.length === 1 ? encontradas[0] : null);
      if (s) elegir(s);
    } else if (e.key === "Escape" && abierta) {
      e.preventDefault();
      setAbierta(false);
    }
  }

  return (
    <div
      className="flex min-w-0 flex-col gap-1.5"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setAbierta(false);
      }}
    >
      <div className="mb-2.5 grid gap-4 sm:grid-cols-2">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="font-bold">{t.pais}</span>
          <select value={pais} onChange={(e) => mudar(e.target.value, "")} className={CONTROL}>
            {LISTA_PAISES.map((p) => (
              <option key={p.id} value={p.id}>
                {tx(p.nombre)}
              </option>
            ))}
          </select>
        </label>
        {/* De las salas de afuera solo se guarda la ciudad, no la provincia. */}
        {pais === "AR" && (
          <label className="flex min-w-0 flex-col gap-1.5">
            <span className="font-bold">{t.provincia}</span>
            <select value={provincia} onChange={(e) => mudar(pais, e.target.value)} className={CONTROL}>
              <option value="">{t.todasLasProvincias}</option>
              {[
                { nombre: t.amba, zonas: ZONAS_AMBA },
                { nombre: t.restoDelPais, zonas: ZONAS_PROVINCIAS },
              ].map((g) => (
                <optgroup key={g.nombre} label={g.nombre}>
                  {g.zonas.map(([z, { label }]) => (
                    <option key={z} value={z}>
                      {tx(label)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        )}
      </div>
      <label htmlFor={id} className="font-bold">
        {t.sala}
      </label>
      <input type="hidden" name="sala" value={elegida?.id ?? ""} />
      <div className="relative">
        <input
          ref={input}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={abierta}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={abierta && activa >= 0 ? `${id}-${activa}` : undefined}
          aria-describedby={`${id}-ayuda`}
          autoComplete="off"
          placeholder={t.salaBuscar}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setElegida(null);
            setActiva(-1);
            setAbierta(true);
          }}
          onFocus={() => setAbierta(true)}
          onClick={() => setAbierta(true)}
          onKeyDown={tecla}
          className="papel min-h-12 w-full min-w-0 rounded-xl border border-borde pr-11 pl-3.5 text-base"
        />
        {texto && (
          <button
            type="button"
            onClick={limpiar}
            aria-label={t.salaBorrar}
            className="absolute inset-y-0 right-0 w-11 text-xl text-texto-suave hover:text-texto"
          >
            ×
          </button>
        )}
        {abierta && encontradas.length > 0 && (
          <ul
            ref={lista}
            id={`${id}-lista`}
            role="listbox"
            aria-label={t.sala}
            className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto overscroll-contain papel rounded-xl border border-borde py-1 shadow-lg"
          >
            {encontradas.map((s, i) => (
              <li
                key={s.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={s.id === elegida?.id}
                // Sin esto el campo pierde el foco y la lista se cierra antes del clic.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => elegir(s)}
                className={`cursor-pointer px-3 py-2 text-sm ${i === activa || s.id === elegida?.id ? "bg-acento-suave" : "hover:bg-fondo-sutil"}`}
              >
                <span className="block">{s.nombre}</span>
                {s.lugar && <span className="block text-xs text-texto-suave">{s.lugar}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p id={`${id}-ayuda`} role="status" className={`text-xs ${sinElegir && !abierta ? "text-alerta" : "text-texto-suave"}`}>
        {delLugar.length === 0 ? t.sinSalas(lugar) : sinElegir && encontradas.length === 0 ? t.salaNoEsta : sinElegir && !abierta ? t.salaSinElegir : t.salaAyuda}
      </p>
      {/* En otra pestaña: acá se perdería lo que ya completó. */}
      <Link href="/salas/proponer" target="_blank" className="self-start text-sm text-acento underline">
        {t.salaNueva}
      </Link>
    </div>
  );
}
