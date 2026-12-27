"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { FormAccion } from "@/components/desafios/form-accion";
import { Boton, Tarjeta } from "@/components/desafios/ui";
import {
  ajustar,
  type Asalto,
  arrancarOParar,
  esperaExtra,
  type Evento,
  type L,
  minutoExtra,
  nuevoAsalto,
  otro,
  PERIODOS,
  quedan,
  quitar,
  reloj,
  seguir,
  tarjeta,
  tic,
  topeReloj,
  toque,
} from "@/lib/desafios/asalto";
import { useTextos } from "@/components/idioma";
import { informar } from "../acciones";

type Nombres = readonly [string, string];

function leerGuardado(clave: string): Asalto {
  try {
    const x = JSON.parse(localStorage.getItem(clave) ?? "null") as Asalto | null;
    if (x?.marcador && x.periodo && Array.isArray(x.registro)) return x;
  } catch {
    // Guardado roto o sin permiso: empieza de cero.
  }
  return nuevoAsalto();
}

const sortearExtra = (x: Asalto, n: number) => minutoExtra(x, Math.random() < 0.5 ? 0 : 1, n);

const hora = () => Date.now();

const sinCambios = () => () => {};

/** El asalto vive en el navegador (sobrevive a recargar), así que solo se dibuja ahí. */
export function Reloj(p: { desafioId: string | null; nombres: Nombres }) {
  const enNavegador = useSyncExternalStore(sinCambios, () => true, () => false);
  return enNavegador ? <Tablero key={p.desafioId ?? "libre"} {...p} /> : null;
}

/** Que no se apague la pantalla mientras corre el reloj. */
function usePantallaPrendida(corriendo: boolean) {
  useEffect(() => {
    if (!corriendo || !("wakeLock" in navigator)) return;
    let bloqueo: WakeLockSentinel | null = null;
    let vivo = true;
    const pedir = () =>
      navigator.wakeLock
        .request("screen")
        .then((b) => (vivo ? (bloqueo = b) : void b.release()))
        .catch(() => {});
    const alVolver = () => document.visibilityState === "visible" && void pedir();
    void pedir();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", alVolver);
      void bloqueo?.release().catch(() => {});
    };
  }, [corriendo]);
}

function Tablero({ desafioId, nombres }: { desafioId: string | null; nombres: Nombres }) {
  const t = useTextos();
  const tr = t.desafios.reloj;
  const clave = `esgrimarket-asalto:${desafioId ?? "libre"}`;
  const [a, setA] = useState<Asalto>(() => leerGuardado(clave));
  const [historia, setHistoria] = useState<Asalto[]>([]);
  const [ahora, setAhora] = useState(() => Date.now());
  usePantallaPrendida(a.corriendo);

  useEffect(() => {
    try {
      localStorage.setItem(clave, JSON.stringify(a));
    } catch {
      // Sin lugar o en modo privado: sigue andando, pero recargar lo pierde.
    }
  }, [a, clave]);

  useEffect(() => {
    if (!a.corriendo) return;
    const id = setInterval(() => {
      const n = Date.now();
      setAhora(n);
      setA((x) => tic(x, n));
    }, 200);
    return () => clearInterval(id);
  }, [a.corriendo]);

  // Avisa que terminó el tiempo, para quien está mirando la pista.
  const eventos = useRef(a.registro.length);
  useEffect(() => {
    const ultimo = a.registro.at(-1);
    if (a.registro.length > eventos.current && ultimo && (ultimo.tipo === "periodo" || ultimo.tipo === "tiempo")) navigator.vibrate?.([300, 150, 300]);
    eventos.current = a.registro.length;
  }, [a.registro]);

  function cambiar(f: (x: Asalto, n: number) => Asalto) {
    const n = hora();
    const y = f(a, n);
    if (y === a) return;
    setHistoria((h) => [...h.slice(-60), a]);
    setAhora(n);
    setA(y);
  }

  const resta = quedan(a, ahora);
  const empate = esperaExtra(a, ahora);
  const nombre = (l: L | null) => (l === null ? "" : nombres[l]);
  const linea = (e: Evento) => `${e.cuando} ${e.reloj} ${tr.ev[e.tipo]?.(nombre(e.lado)) ?? e.tipo} (${e.marcador})`;

  const grande = a.descanso
    ? { texto: tr.seguirYa, hacer: seguir, clase: "border-2 border-acento text-acento" }
    : empate
      ? { texto: tr.minutoExtra, hacer: sortearExtra, clase: "bg-acento text-acento-texto" }
      : a.corriendo
        ? { texto: tr.alto, hacer: arrancarOParar, clase: "bg-red-600 text-white" }
        : { texto: tr.allez, hacer: arrancarOParar, clase: "bg-green-700 text-white" };

  return (
    <div className="flex min-h-[calc(100svh-13rem)] flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        {([0, 1] as const).map((l) => (
          <LadoPista
            key={l}
            nombre={nombres[l]}
            a={a}
            l={l}
            onToque={() => cambiar((x, n) => toque(x, l, n))}
            onQuitar={() => cambiar((x, n) => quitar(x, l, n))}
            onTarjeta={(tipo) => cambiar((x, n) => tarjeta(x, l, tipo, n))}
          />
        ))}
      </div>

      <div className="text-center">
        <p className={`text-sm ${a.descanso || a.extra ? "font-semibold" : "text-texto-suave"}`}>
          {a.extra ? tr.extra(nombre(a.extra.prioridad)) : a.descanso ? tr.descanso(a.periodo + 1) : tr.periodo(a.periodo, PERIODOS)}
        </p>
        <div className="flex items-center justify-center gap-3">
          <Minuto signo={-1} onClick={() => cambiar((x, n) => ajustar(x, -1, n))} disabled={!!a.fin || resta <= 60_000} />
          <p className="min-w-[8.5rem] text-6xl font-semibold tabular-nums">{reloj(resta)}</p>
          <Minuto signo={1} onClick={() => cambiar((x, n) => ajustar(x, 1, n))} disabled={!!a.fin || resta >= topeReloj(a)} />
        </div>
      </div>

      {!a.fin && (
        <button type="button" onClick={() => cambiar(grande.hacer)} className={`min-h-24 w-full flex-1 rounded-xl text-4xl font-semibold ${grande.clase}`}>
          {grande.texto}
        </button>
      )}

      {a.fin && (
        <Tarjeta titulo={tr.gano(nombres[a.fin.ganador], `${a.marcador[a.fin.ganador]}-${a.marcador[otro(a.fin.ganador)]}`)}>
          <p className="text-sm">{t.desafios.detalle.motivos[a.fin.motivo]}</p>
          {desafioId ? (
            <>
              <p className="text-sm text-texto-suave">{tr.enviarAyuda}</p>
              <FormAccion accion={informar.bind(null, desafioId)}>
                {({ pendiente }) => (
                  <>
                    <input type="hidden" name="ganador" value={a.fin!.ganador === 0 ? "retador" : "desafiado"} />
                    <input type="hidden" name="toques_retador" value={a.marcador[0]} />
                    <input type="hidden" name="toques_desafiado" value={a.marcador[1]} />
                    <input type="hidden" name="motivo" value={a.fin!.motivo} />
                    <input type="hidden" name="fecha" value={new Date(ahora).toLocaleDateString("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" })} />
                    <input type="hidden" name="registro" value={JSON.stringify(a.registro.map(linea))} />
                    <Boton disabled={pendiente} className="self-start">
                      {pendiente ? t.comun.acciones.enviando : t.desafios.detalle.enviarResultado}
                    </Boton>
                  </>
                )}
              </FormAccion>
            </>
          ) : (
            <Boton
              className="self-start"
              onClick={() => {
                setHistoria([]);
                setA(nuevoAsalto());
              }}
            >
              {tr.otro}
            </Boton>
          )}
        </Tarjeta>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Boton
          type="button"
          variante="secundario"
          disabled={historia.length === 0}
          onClick={() => {
            const previo = historia.at(-1);
            if (!previo) return;
            setHistoria((h) => h.slice(0, -1));
            // Vuelve parado, con el tiempo de ahora si no se pasó de período.
            const mismoTramo = previo.periodo === a.periodo && previo.descanso === a.descanso && !!previo.extra === !!a.extra;
            setA({ ...previo, corriendo: false, desde: null, restante: mismoTramo && previo.corriendo ? resta : previo.restante });
          }}
        >
          {tr.deshacer}
        </Boton>
        <Boton
          type="button"
          variante="link"
          onClick={() => {
            if (!window.confirm(tr.confirmarDeCero)) return;
            setHistoria([]);
            setA(nuevoAsalto());
          }}
        >
          {tr.deCero}
        </Boton>
      </div>

      {a.registro.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer">{t.desafios.detalle.registro}</summary>
          <ol className="mt-2 flex flex-col gap-1 tabular-nums text-texto-suave">
            {a.registro.map((e, i) => (
              <li key={i}>{linea(e)}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

function Minuto({ signo, onClick, disabled }: { signo: 1 | -1; onClick: () => void; disabled: boolean }) {
  const t = useTextos().desafios.reloj;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={signo > 0 ? t.masMinuto : t.menosMinuto}
      className="min-h-11 shrink-0 rounded-lg border border-borde px-3 text-sm tabular-nums disabled:opacity-40"
    >
      {signo > 0 ? "+1" : "−1"} {t.min}
    </button>
  );
}

function LadoPista({
  nombre,
  a,
  l,
  onToque,
  onQuitar,
  onTarjeta,
}: {
  nombre: string;
  a: Asalto;
  l: L;
  onToque: () => void;
  onQuitar: () => void;
  onTarjeta: (t: "amarilla" | "roja" | "negra") => void;
}) {
  const t = useTextos().desafios.reloj;
  const fin = !!a.fin;
  const { amarillas, rojas, negra } = a.tarjetas[l];
  const boton = "min-h-11 rounded-lg px-1 text-xs font-semibold disabled:opacity-40";
  return (
    <section aria-label={nombre} className="flex min-w-0 flex-col gap-2 text-center">
      <p className="truncate font-semibold">{nombre}</p>
      {/* Alto fijo: si no, al sacar una tarjeta los marcadores se desalinean. */}
      <p className="min-h-4 truncate text-xs text-texto-suave">{t.tarjetas(amarillas, rojas, negra)}</p>
      <p className="text-7xl font-semibold leading-none tabular-nums" aria-live="polite">
        {a.marcador[l]}
      </p>
      <button
        type="button"
        onClick={onToque}
        disabled={fin}
        aria-label={t.toquePara(nombre)}
        className="min-h-16 rounded-xl bg-acento text-2xl font-semibold tracking-tight text-acento-texto active:opacity-80 disabled:opacity-40"
      >
        +1
      </button>
      <button
        type="button"
        onClick={onQuitar}
        disabled={fin || a.marcador[l] === 0}
        aria-label={t.sacarToque(nombre)}
        className="min-h-11 rounded-lg border border-borde font-medium disabled:opacity-40"
      >
        −1
      </button>
      <div className="grid grid-cols-3 gap-1">
        <button type="button" disabled={fin} onClick={() => onTarjeta("amarilla")} className={`${boton} bg-yellow-300 text-black`}>
          {t.amarilla}
        </button>
        <button type="button" disabled={fin} onClick={() => onTarjeta("roja")} className={`${boton} bg-red-600 text-white`}>
          {t.roja}
        </button>
        <button
          type="button"
          disabled={fin}
          onClick={() => window.confirm(t.confirmarNegra(nombre)) && onTarjeta("negra")}
          className={`${boton} bg-black text-white dark:border dark:border-zinc-600`}
        >
          {t.negra}
        </button>
      </div>
    </section>
  );
}
