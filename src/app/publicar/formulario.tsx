"use client";

import { LARGO_DE_CABLE } from "@/lib/idioma/idioma";
import { Txt, useTx } from "@/components/idioma";
import dynamic from "next/dynamic";
import Image from "next/image";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";

import { actualizarPublicacion, crearPublicacion } from "@/acciones/publicar";
import { hostsPermitidos } from "@/lib/contacto-externo";
import { formatearARS, formatearUSD } from "@/lib/dolar";
import { urlFoto } from "@/lib/fotos";
import { normalizarMonto, tituloAutomatico } from "@/lib/publicar";
import { RADIO_DISPLAY_M, ZONAS, difuminarUbicacion, paisDeZonas, type ZonaPais } from "@/lib/geo";
import { CampoTelefono } from "@/components/campo-telefono";
import { SelectorZonas } from "@/components/selector-zonas";
import { crearClienteNavegador } from "@/lib/supabase/client";
import {
  ANIO_MINIMO,
  ARMAS,
  CATEGORIAS,
  ESCALAS_TALLE,
  ESTADOS,
  EMPUNADURAS,
  MANOS,
  MARCAS_SUGERIDAS,
  MONEDAS,
  NIVELES_PROTECCION,
  TIPOS_CON_EMPUNADURA,
  TIPOS_POR_CATEGORIA,
  anioMaximo,
  metaTipo,
  type Arma,
  type Categoria,
} from "@/lib/taxonomy";

// 16 px y no menos: con letra más chica el iPhone hace zoom solo al tocar.
const CAMPO =
  "w-full min-h-12 rounded-xl border border-texto-suave/50 bg-fondo-elevado px-3.5 text-base " +
  "hover:border-acento focus:border-acento";

const OPCION =
  "min-h-12 flex items-center rounded-full border border-texto-suave/50 px-4 font-medium cursor-pointer " +
  "hover:border-acento has-checked:border-acento has-checked:bg-acento has-checked:text-acento-texto " +
  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-acento";

// Leaflet toca `window` al importarse, y además pesa: se carga sólo si la
// persona decide marcar la ubicación en el mapa.
const MapaSelector = dynamic(() => import("@/components/mapa-selector"), {
  ssr: false,
  loading: () => (
    <div className="h-72 w-full rounded-lg border border-borde bg-fondo-sutil grid place-items-center text-sm text-texto-suave">
      <Txt>Cargando el mapa…</Txt>
    </div>
  ),
});

function Campo({
  etiqueta,
  para,
  ayuda,
  opcional = false,
  error,
  children,
}: {
  etiqueta: string;
  /** El id del control. Sin él es un grupo: varias casillas, una pregunta. */
  para?: string;
  ayuda?: string;
  opcional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  const tx = useTx();
  const titulo = (
    <>
      {etiqueta}
      {opcional && <span className="font-normal text-texto-suave"> {tx("(opcional)")}</span>}
    </>
  );
  const resto = (
    <>
      {children}
      {ayuda && <p className="text-sm text-texto-suave mt-1.5">{ayuda}</p>}
      {error && (
        <p role="alert" className="text-sm font-medium text-alerta mt-1.5">
          {tx(error)}
        </p>
      )}
    </>
  );

  return para ? (
    <div>
      <label htmlFor={para} className="block font-bold mb-2">
        {titulo}
      </label>
      {resto}
    </div>
  ) : (
    <fieldset>
      <legend className="font-bold mb-2">{titulo}</legend>
      {resto}
    </fieldset>
  );
}

function Opcion({
  tipo,
  children,
  ...props
}: { tipo: "radio" | "checkbox" } & Omit<React.ComponentProps<"input">, "type">) {
  return (
    <label className={OPCION}>
      <input type={tipo} className="sr-only" {...props} />
      {children}
    </label>
  );
}

type Sala = { id: string; nombre: string; barrio: string | null };

/** Valores de una publicación existente, cuando el formulario se usa para editar. */
export type PublicacionEditable = {
  id: string;
  titulo: string;
  descripcion: string;
  categoria: string;
  tipo: string;
  armas_compatibles: string[];
  es_electrica: boolean | null;
  empunadura: string | null;
  talle: string | null;
  nivel_proteccion: string | null;
  mano: string | null;
  marca: string | null;
  anio: number | null;
  estado: string;
  moneda_base: string;
  monto: number;
  unidades: number;
  zonas: string[];
  barrio: string | null;
  sala_entrega_id: string | null;
  url_contacto: string | null;
  en_instagram: boolean;
  /** Ya se posteó: elegir que no salga no lo baja. */
  ya_en_instagram: boolean;
  fotos: string[];
};

export function FormularioPublicar({
  telefonoGuardado,
  salas,
  inicial,
  pieza = null,
  puedeCargarStock = false,
  esAdmin = false,
  zonasDelPerfil = [],
  zonaDeConexion,
}: {
  telefonoGuardado: string;
  salas: Sala[];
  inicial?: PublicacionEditable;
  /** Qué va a publicar, si ya lo eligió desde el álbum. */
  pieza?: { categoria: Categoria; tipo: string } | null;
  /** Admins y cuentas pagas. El permiso real lo aplica la base. */
  puedeCargarStock?: boolean;
  /** Sólo admin: habilita el link de contacto. La policy de la tabla lo exige. */
  esAdmin?: boolean;
  /** Zonas habituales del perfil: vienen marcadas de entrada. */
  zonasDelPerfil?: string[];
  /** El país de la conexión, si no es Argentina y se puede publicar ahí. */
  zonaDeConexion?: ZonaPais;
}) {
  const tx = useTx();
  const editando = Boolean(inicial);
  const [estado, accion, enviando] = useActionState(
    editando ? actualizarPublicacion : crearPublicacion,
    {},
  );

  const [que, setQue] = useState(
    inicial
      ? `${inicial.categoria}/${inicial.tipo}`
      : pieza
        ? `${pieza.categoria}/${pieza.tipo}`
        : "",
  );
  const [categoria, tipo] = (que ? que.split("/") : ["", ""]) as [Categoria | "", string];
  const meta = categoria && tipo ? metaTipo(categoria, tipo) : null;
  const armasPosibles = meta?.armas ?? [];

  const [armas, setArmas] = useState<string[]>(
    inicial?.armas_compatibles ?? [...armasPosibles],
  );
  const [talle, setTalle] = useState(inicial?.talle ?? "");
  const [mano, setMano] = useState(inicial?.mano ?? "");
  const [marca, setMarca] = useState(inicial?.marca ?? "");
  const [monedaElegida, setMoneda] = useState(inicial?.moneda_base ?? "USD");
  const [precio, setPrecio] = useState(inicial ? String(inicial.monto).replace(".", ",") : "");
  const monto = normalizarMonto(precio);

  // `null` es "el que se arma solo". Escribir otro lo fija, y borrarlo vuelve
  // al automático.
  const [tituloPropio, setTituloPropio] = useState<string | null>(inicial?.titulo ?? null);
  const automatico = tituloAutomatico({ categoria, tipo, armas, talle, mano, marca });

  const [zonas, setZonas] = useState<string[]>(
    inicial?.zonas ?? (zonasDelPerfil.length > 0 ? zonasDelPerfil : zonaDeConexion ? [zonaDeConexion] : []),
  );
  const pais = paisDeZonas(zonas);
  // Los pesos son los argentinos: afuera sólo dólares.
  const moneda = pais === "AR" ? monedaElegida : "USD";
  const [fotos, setFotos] = useState<string[]>(inicial?.fotos ?? []);
  const [subiendo, setSubiendo] = useState(false);
  const [errorFotos, setErrorFotos] = useState("");
  const [ubicacion, setUbicacion] = useState<{ lat: number; lng: number } | null>(null);
  const [errorUbicacion, setErrorUbicacion] = useState("");
  const [mostrarMapa, setMostrarMapa] = useState(false);

  const formulario = useRef<HTMLFormElement>(null);
  const errorDe = (campo: string) => (estado.campo === campo ? estado.error : undefined);

  // El error puede estar varias pantallas más arriba del botón.
  useEffect(() => {
    if (!estado.campo) return;
    const control = formulario.current?.querySelector<HTMLElement>(
      `[name="${estado.campo}"]:not([type="hidden"]), [data-campo="${estado.campo}"]`,
    );
    const detalles = control?.closest("details");
    if (detalles) detalles.open = true;
    control?.focus();
    control?.closest("fieldset, div")?.scrollIntoView({ block: "center" });
  }, [estado]);

  function elegirQue(valor: string) {
    const [c, t] = valor.split("/");
    setQue(valor);
    // Cada cosa tiene sus armas y su escala de talle: lo de antes no sirve.
    setArmas([...(metaTipo(c as Categoria, t)?.armas ?? [])]);
    setTalle("");
    setMano("");
  }

  /**
   * Se manda a mano y no con `action`: así React no vacía los campos cuando el
   * servidor devuelve un error, que obligaba a escribir todo de nuevo.
   */
  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    datos.set("monto", monto);
    startTransition(() => accion(datos));
  }

  async function subirFotos(archivos: File[]) {
    setSubiendo(true);
    setErrorFotos("");
    try {
      const { default: comprimir } = await import("browser-image-compression");
      const supabase = crearClienteNavegador();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setErrorFotos(tx("Se cerró tu sesión. Volvé a ingresar para subir fotos."));
        return;
      }

      for (const archivo of archivos.slice(0, 6 - fotos.length)) {
        // Las fotos de celular pesan 4 MB o más. Los topes están puestos
        // mirando lo que la página realmente muestra: las tarjetas se ven a
        // unos 400 px y el detalle a 800, así que 1400 deja margen para
        // pantallas retina y nada más. Subir de ahí gasta el bucket gratuito
        // en píxeles que nadie ve.
        const chico = await comprimir(archivo, {
          maxSizeMB: 0.25,
          maxWidthOrHeight: 1400,
          useWebWorker: true,
          // Sin esto la librería conserva el formato original: un PNG sigue
          // siendo PNG, pesa varias veces más que un JPEG para la misma foto,
          // y el archivo termina llamándose .jpg sin serlo.
          fileType: "image/jpeg",
          initialQuality: 0.82,
        });

        const ruta = `${user.id}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from("fotos")
          .upload(ruta, chico, {
            contentType: "image/jpeg",
            // Sin esto Supabase sirve la foto con `no-cache` y el optimizador
            // de imágenes la vuelve a procesar cada vez que alguien la mira.
            cacheControl: "31536000",
          });

        // De a una: si falla la tercera, las dos primeras ya quedaron.
        if (error) setErrorFotos(tx("Alguna foto no se pudo subir. Probá de nuevo."));
        else setFotos((f) => [...f, ruta]);
      }
    } catch {
      setErrorFotos(tx("No pudimos leer esa foto. Probá con otra, o con una captura de pantalla."));
    } finally {
      setSubiendo(false);
    }
  }

  async function quitarFoto(ruta: string) {
    setFotos((f) => f.filter((x) => x !== ruta));
    await crearClienteNavegador().storage.from("fotos").remove([ruta]);
  }

  function pedirUbicacion() {
    setErrorUbicacion("");
    if (!navigator.geolocation) {
      setErrorUbicacion(tx("Tu navegador no permite compartir ubicación. Marcala en el mapa."));
      setMostrarMapa(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Se difumina acá, en el navegador: la coordenada exacta no sale
        // nunca del dispositivo. Ni siquiera llega al servidor.
        setUbicacion(
          difuminarUbicacion({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        );
      },
      (err) => {
        // Cada causa se arregla distinto, así que decir cuál es no es un
        // lujo: un "no pudimos leer tu ubicación" deja a la persona sin
        // saber si tiene que tocar el navegador o el sistema operativo.
        const porCodigo: Record<number, string> = {
          1: tx("Bloqueaste el permiso de ubicación para este sitio. Podés habilitarlo desde el candado en la barra de direcciones, o marcarla en el mapa."),
          2: tx("Tu dispositivo no pudo determinar dónde estás. En una computadora suele pasar: marcala en el mapa."),
          3: tx("Tardó demasiado en responder. Probá de nuevo o marcala en el mapa."),
        };
        setErrorUbicacion(porCodigo[err.code] ?? tx("No pudimos leer tu ubicación."));
        setMostrarMapa(true);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  return (
    <form ref={formulario} onSubmit={enviar} className="space-y-8">
      {inicial && <input type="hidden" name="id" value={inicial.id} />}
      <input type="hidden" name="categoria" value={categoria} />
      <input type="hidden" name="tipo" value={tipo} />

      {/* ─────────── Fotos: es lo que ya tiene en la mano ─────────── */}

      <Campo
        etiqueta={tx("Fotos")}
        ayuda={tx("Hasta 6. La primera es la que se ve en la portada.")}
        error={errorFotos || errorDe("fotos")}
      >
        <ul className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {fotos.map((f, i) => (
            <li key={f}>
              <div className="relative aspect-square overflow-hidden rounded-xl bg-figurita-foto">
                <Image
                  src={urlFoto(f)}
                  alt={tx("Foto {0}", i + 1)}
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <input type="hidden" name="fotos" value={f} />
              {/* Las que ya estaban publicadas no se quitan desde acá: al
                  guardar sólo se agregan. */}
              {!inicial?.fotos.includes(f) && (
                <button
                  type="button"
                  onClick={() => quitarFoto(f)}
                  aria-label={tx("Quitar foto {0}", i + 1)}
                  className="min-h-11 w-full text-sm font-medium underline underline-offset-4 hover:text-alerta"
                >
                  {tx("Quitar")}
                </button>
              )}
            </li>
          ))}
          {fotos.length < 6 && (
            <li className={fotos.length === 0 ? "col-span-full" : undefined}>
              <label
                className={`flex items-center justify-center rounded-xl border-[3px] border-dashed border-acento bg-acento-suave text-center font-bold cursor-pointer hover:border-solid has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-acento ${
                  fotos.length === 0 ? "min-h-36 text-lg" : "aspect-square"
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  data-campo="fotos"
                  disabled={subiendo}
                  onChange={(e) => {
                    // Copiar antes de vaciar: la lista es la del propio campo.
                    const archivos = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    if (archivos.length > 0) subirFotos(archivos);
                  }}
                  className="sr-only"
                />
                <span aria-live="polite" className="px-2">
                  {subiendo ? tx("Subiendo…") : fotos.length === 0 ? tx("Agregar fotos") : tx("Agregar otra")}
                </span>
              </label>
            </li>
          )}
        </ul>
      </Campo>

      {/* ─────────── Qué es ─────────── */}

      <Campo etiqueta={tx("¿Qué es?")} para="que" error={errorDe("categoria") ?? errorDe("tipo")}>
        {/* Una sola lista: la categoría sale de lo que se elige, y preguntarla
            aparte obligaba a adivinar en cuál va un guante. */}
        <select
          id="que"
          data-campo="tipo"
          required
          value={que}
          onChange={(e) => elegirQue(e.target.value)}
          className={CAMPO}
        >
          <option value="">{tx("Elegí…")}</option>
          {Object.entries(CATEGORIAS).map(([c, label]) => (
            <optgroup key={c} label={tx(label)}>
              {Object.entries(TIPOS_POR_CATEGORIA[c as Categoria]).map(([t, m]) => (
                <option key={t} value={`${c}/${t}`}>{tx(m.label)}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </Campo>

      {meta && (
        <>
          {/* Si sirve para una sola arma no hay nada que preguntar. */}
          {armasPosibles.length === 1 ? (
            <input type="hidden" name="armas" value={armasPosibles[0]} />
          ) : (
            <Campo
              etiqueta={tx("¿Para qué arma sirve?")}
              ayuda={tx("Si sirve para todas, dejalas marcadas.")}
              error={errorDe("armas")}
            >
              <div className="flex flex-wrap gap-2">
                {armasPosibles.map((a) => (
                  <Opcion
                    key={a}
                    tipo="checkbox"
                    name="armas"
                    value={a}
                    checked={armas.includes(a)}
                    onChange={(e) =>
                      setArmas(
                        armasPosibles.filter((x) =>
                          x === a ? e.target.checked : armas.includes(x),
                        ),
                      )
                    }
                  >
                    {tx(ARMAS[a as Arma])}
                  </Opcion>
                ))}
              </div>
            </Campo>
          )}

          {meta.electricidad === "segun" && (
            <Campo key={`electrica-${que}`} etiqueta={tx("¿Es eléctrica?")}>
              <div className="flex flex-wrap gap-2">
                {[
                  ["si", tx("Sí")],
                  ["no", tx("No")],
                ].map(([v, l]) => (
                  <Opcion
                    key={v}
                    tipo="radio"
                    name="es_electrica"
                    value={v}
                    required
                    defaultChecked={
                      inicial?.es_electrica != null && (v === "si") === inicial.es_electrica
                    }
                  >
                    {tx(l)}
                  </Opcion>
                ))}
              </div>
            </Campo>
          )}

          {meta.talle && (
            <Campo etiqueta={meta.talle === "cable" ? LARGO_DE_CABLE[tx.idioma] : tx("Talle")} para="talle">
              <select
                id="talle"
                name="talle"
                value={talle}
                onChange={(e) => setTalle(e.target.value)}
                className={CAMPO}
              >
                <option value="">{tx("No sé")}</option>
                {/* Hay publicaciones con talles de otra escala ("152"): sin
                    esta opción, editarlas se los borraba. */}
                {talle && !(ESCALAS_TALLE[meta.talle] as readonly string[]).includes(talle) && (
                  <option value={talle}>{talle}</option>
                )}
                {ESCALAS_TALLE[meta.talle].map((t) => (
                  <option key={t} value={t}>{tx(t)}</option>
                ))}
              </select>
            </Campo>
          )}

          {meta.mano && (
            <Campo etiqueta={tx("¿Para qué mano?")}>
              <div className="flex flex-wrap gap-2">
                {Object.keys(MANOS).map((id) => (
                  <Opcion
                    key={id}
                    tipo="radio"
                    name="mano"
                    value={id}
                    required
                    checked={mano === id}
                    onChange={() => setMano(id)}
                  >
                    {id === "indistinto" ? tx("Las dos") : tx(MANOS[id as keyof typeof MANOS])}
                  </Opcion>
                ))}
              </div>
            </Campo>
          )}

          <Campo
            etiqueta={tx("Título")}
            para="titulo"
            ayuda={
              tituloPropio === null && automatico
                ? tx("Lo armamos con lo que elegiste. Podés cambiarlo.")
                : undefined
            }
            error={errorDe("titulo")}
          >
            <input
              id="titulo"
              name="titulo"
              required
              minLength={3}
              maxLength={90}
              value={tituloPropio ?? automatico}
              onChange={(e) => setTituloPropio(e.target.value)}
              onBlur={() => !tituloPropio?.trim() && setTituloPropio(null)}
              placeholder={tx("Contá en pocas palabras qué es")}
              className={CAMPO}
            />
          </Campo>
        </>
      )}

      {/* ─────────── Estado y precio ─────────── */}

      <Campo etiqueta={tx("Estado")} error={errorDe("estado")}>
        <div className="flex flex-wrap gap-2">
          {Object.entries(ESTADOS).map(([id, l]) => (
            <Opcion
              key={id}
              tipo="radio"
              name="estado"
              value={id}
              required
              defaultChecked={inicial?.estado === id}
            >
              {tx(l)}
            </Opcion>
          ))}
        </div>
      </Campo>

      <Campo
        etiqueta={tx("Precio")}
        para="monto"
        ayuda={
          pais !== "AR"
            ? tx("Fuera de Argentina el precio va en dólares.")
            : monto
            ? tx("Se publica a {0}. También se muestra en {1}, al blue del día.", moneda === "USD" ? formatearUSD(Number(monto), tx.region) : formatearARS(Number(monto), tx.region), moneda === "USD" ? tx("pesos") : tx("dólares"))
            : tx("Se muestra en pesos y en dólares, al blue del día.")
        }
        error={errorDe("monto")}
      >
        <div className="flex gap-2">
          <select
            name="moneda_base"
            aria-label={tx("Moneda")}
            className={`${CAMPO} w-32! shrink-0`}
            value={moneda}
            onChange={(e) => setMoneda(e.target.value)}
          >
            {Object.entries(MONEDAS).filter(([id]) => pais === "AR" || id === "USD").map(([id, l]) => (
              <option key={id} value={id}>{tx(l)}</option>
            ))}
          </select>
          <input
            id="monto"
            name="monto"
            required
            inputMode="decimal"
            placeholder={moneda === "USD" ? "80" : "150.000"}
            value={precio}
            onChange={(e) => setPrecio(e.target.value)}
            className={`${CAMPO} min-w-0 flex-1`}
          />
        </div>
      </Campo>

      {/*
        El campo sólo existe para quien puede usarlo. A alguien que vende su
        careta usada preguntarle "¿cuántas unidades?" no tiene sentido, y la
        base lo rechazaría igual.
      */}
      {puedeCargarStock && (
        <Campo
          etiqueta={tx("Unidades disponibles")}
          para="unidades"
          error={errorDe("unidades")}
          ayuda={tx("Cuántas tenés de este mismo artículo.")}
        >
          <input
            id="unidades"
            name="unidades"
            type="number"
            min={1}
            max={999}
            defaultValue={inicial?.unidades ?? 1}
            className={`${CAMPO} w-32`}
          />
        </Campo>
      )}

      <Campo
        etiqueta={tx("¿Dónde lo entregás?")}
        error={errorDe("zonas")}
        ayuda={
          pais !== "AR" ? undefined : zonasDelPerfil.length > 0 && !inicial
            ? tx("Vienen marcadas las de tu perfil. Podés recortarlas para esta publicación.")
            : tx("Podés marcar más de una.")
        }
      >
        <SelectorZonas nombre="zonas" seleccionadas={zonas} alCambiar={setZonas} />
      </Campo>

      {pais !== "AR" && (
        <Campo etiqueta={tx("Ciudad")} para="ciudad">
          <input
            id="ciudad"
            name="barrio"
            required
            maxLength={80}
            defaultValue={inicial && paisDeZonas(inicial.zonas) === pais ? (inicial.barrio ?? "") : ""}
            className={CAMPO}
          />
        </Campo>
      )}

      {/*
        El teléfono es del perfil, no de la publicación: se pide una sola vez.
        Mostrar el campo lleno en cada publicación hacía pensar que había que
        cargarlo siempre.
      */}
      {telefonoGuardado ? (
        <div className="rounded-lg border border-borde bg-fondo-sutil px-4 py-3 text-sm">
          {tx("Te van a contactar al")} <strong>{telefonoGuardado}</strong>.{" "}
          <a href="/cuenta" className="text-acento underline">
            {tx("Cambiar")}
          </a>
        </div>
      ) : (
        <Campo
          etiqueta={tx("Tu WhatsApp")}
          error={errorDe("telefono")}
          ayuda={tx("Se guarda en tu perfil y se usa en todas tus publicaciones. No se muestra en la página: aparece detrás de un botón.")}
        >
          <CampoTelefono key={pais} paisInicial={pais} requerido className={CAMPO} />
        </Campo>
      )}

      <Campo
        etiqueta={tx("Descripción")}
        para="descripcion"
        opcional
        ayuda={tx("El uso que tuvo, si tiene algún detalle, por qué lo vendés.")}
      >
        <textarea
          id="descripcion"
          name="descripcion"
          rows={3}
          maxLength={2000}
          defaultValue={inicial?.descripcion ?? ""}
          className={`${CAMPO} py-3`}
        />
      </Campo>

      {/* ─────────── Lo que suma pero no hace falta ─────────── */}

      {/* Cerrado, sus campos se mandan igual. Si uno no valida, se abre: el
          navegador no puede señalar algo que no se ve. */}
      <details
        open={editando}
        onInvalidCapture={(e) => {
          e.currentTarget.open = true;
        }}
        className="rounded-2xl bg-fondo-sutil"
      >
        <summary className="min-h-14 px-4 py-3 cursor-pointer font-bold">
          {tx("Agregar más datos")}
          <span className="font-normal text-texto-suave"> {tx("(opcional)")}</span>
        </summary>

        <div className="space-y-8 px-4 pt-3 pb-6">
          <div className="grid grid-cols-2 gap-4">
            <Campo etiqueta={tx("Marca")} para="marca">
              <input
                id="marca"
                name="marca"
                list="marcas"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                className={CAMPO}
              />
              <datalist id="marcas">
                {MARCAS_SUGERIDAS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </Campo>

            <Campo etiqueta={tx("Año")} para="anio" error={errorDe("anio")}>
              <input
                id="anio"
                name="anio"
                type="number"
                min={ANIO_MINIMO}
                max={anioMaximo()}
                defaultValue={inicial?.anio ?? ""}
                className={CAMPO}
              />
            </Campo>
          </div>

          {meta && (TIPOS_CON_EMPUNADURA as readonly string[]).includes(tipo) && (
            <Campo etiqueta={tx("Empuñadura")} para="empunadura">
              <select
                id="empunadura"
                name="empunadura"
                className={CAMPO}
                defaultValue={inicial?.empunadura ?? ""}
              >
                <option value="">{tx("No sé")}</option>
                {Object.entries(EMPUNADURAS).map(([id, l]) => (
                  <option key={id} value={id}>{tx(l)}</option>
                ))}
              </select>
            </Campo>
          )}

          {meta?.proteccion && (
            <Campo
              etiqueta={tx("Nivel de protección")}
              para="nivel_proteccion"
              ayuda={tx("Está en la etiqueta cosida por dentro.")}
            >
              <select
                id="nivel_proteccion"
                name="nivel_proteccion"
                className={CAMPO}
                defaultValue={inicial?.nivel_proteccion ?? "no_aplica"}
              >
                {Object.entries(NIVELES_PROTECCION).map(([id, l]) => (
                  <option key={id} value={id}>{tx(l)}</option>
                ))}
              </select>
            </Campo>
          )}

          {zonas.includes("caba") && (
            <Campo etiqueta={tx("Barrio de CABA")} para="barrio">
              <select
                id="barrio"
                name="barrio"
                className={CAMPO}
                defaultValue={inicial?.barrio ?? ""}
              >
                <option value="">{tx("Sin especificar")}</option>
                {ZONAS.caba.barrios.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </Campo>
          )}

          {salas.length > 0 && (
            <Campo
              etiqueta={tx("¿Lo llevás a alguna sala?")}
              para="sala_entrega_id"
              ayuda={tx("Es la forma más cómoda de entregar: se lo das en el entrenamiento.")}
            >
              <select
                id="sala_entrega_id"
                name="sala_entrega_id"
                className={CAMPO}
                defaultValue={inicial?.sala_entrega_id ?? ""}
              >
                <option value="">{tx("No, coordino por WhatsApp")}</option>
                {salas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                    {s.barrio ? ` — ${s.barrio}` : ""}
                  </option>
                ))}
              </select>
            </Campo>
          )}

          <Campo
            etiqueta={tx("Ubicación aproximada en el mapa")}
            ayuda={tx("Se muestra un círculo de {0} m, nunca tu dirección exacta.", RADIO_DISPLAY_M)}
          >
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={pedirUbicacion}
                className="min-h-11 rounded-full border border-texto-suave/50 px-4 text-sm font-medium hover:border-acento"
              >
                {tx("Usar mi ubicación actual")}
              </button>
              <button
                type="button"
                onClick={() => setMostrarMapa((v) => !v)}
                className="min-h-11 rounded-full border border-texto-suave/50 px-4 text-sm font-medium hover:border-acento"
              >
                {mostrarMapa ? tx("Ocultar el mapa") : tx("Marcar en el mapa")}
              </button>
              {ubicacion && (
                <button
                  type="button"
                  onClick={() => {
                    setUbicacion(null);
                    setErrorUbicacion("");
                  }}
                  className="min-h-11 rounded-full border border-texto-suave/50 px-4 text-sm font-medium text-texto-suave hover:border-alerta hover:text-alerta"
                >
                  {tx("Quitar")}
                </button>
              )}
            </div>

            {errorUbicacion && (
              <p className="text-sm text-alerta mt-2">{errorUbicacion}</p>
            )}

            {ubicacion && (
              <p className="text-sm text-precio mt-2">
                {tx("Listo. Se va a mostrar una zona aproximada, corrida al azar.")}
              </p>
            )}

            {mostrarMapa && (
              <div className="mt-2">
                <MapaSelector
                  valor={ubicacion}
                  alElegir={(p) => {
                    setUbicacion(p);
                    setErrorUbicacion("");
                  }}
                />
                <p className="text-xs text-texto-suave mt-1">
                  {tx("Tocá el mapa donde se retira. No hace falta precisión: lo que se publica es el círculo, no el punto.")}
                </p>
              </div>
            )}
            {ubicacion && (
              <>
                <input type="hidden" name="lat_aprox" value={ubicacion.lat} />
                <input type="hidden" name="lng_aprox" value={ubicacion.lng} />
              </>
            )}
          </Campo>

          {/*
            Mandar gente fuera del sitio es exactamente el movimiento de una
            estafa, así que el campo existe sólo para un admin y la policy de la
            tabla lo vuelve a exigir del lado de la base.
          */}
          {esAdmin && (
            <Campo
              etiqueta={tx("Link de contacto (sólo admin)")}
              para="url_contacto"
              error={errorDe("url_contacto")}
              ayuda={
                tx("Si lo completás, el botón deja de abrir WhatsApp y lleva a este link. ") +
                tx("Para lo que se encarga por formulario. Vacío = WhatsApp. ") +
                tx("Dominios habilitados: {0}.", hostsPermitidos().join(", "))
              }
            >
              <input
                id="url_contacto"
                name="url_contacto"
                type="url"
                inputMode="url"
                maxLength={500}
                placeholder="https://…"
                defaultValue={inicial?.url_contacto ?? ""}
                className={CAMPO}
              />
            </Campo>
          )}
        </div>
      </details>

      {/* Si el error es de un campo, ya se muestra al lado de ese campo. */}
      {estado.error && !estado.campo && (
        <p role="alert" className="rounded-xl border border-alerta/40 bg-alerta/10 px-4 py-3 text-alerta">
          {tx(estado.error)}
        </p>
      )}

      {inicial?.ya_en_instagram ? (
        <p className="text-sm text-texto-suave">
          {tx("Ya salió en el Instagram de Esgrimarket. Si querés que lo saquemos, escribinos.")}
        </p>
      ) : (
        <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-texto-suave/50 px-4 py-3 hover:border-acento">
          <input
            type="checkbox"
            name="en_instagram"
            defaultChecked={inicial?.en_instagram ?? true}
            className="mt-0.5 size-5 shrink-0 accent-acento"
          />
          <span>
            <span className="font-medium">{tx("Mostrarla también en el Instagram de Esgrimarket")}</span>
            <span className="block text-sm text-texto-suave">
              {tx("Salen el título, el precio, la zona y la primera foto. Tu nombre y tu teléfono no.")}
            </span>
          </span>
        </label>
      )}

      <button
        type="submit"
        disabled={enviando || subiendo || (!editando && fotos.length === 0)}
        className="w-full min-h-14 rounded-full bg-acento text-acento-texto text-lg font-extrabold hover:opacity-90 disabled:opacity-60"
      >
        {enviando
          ? editando
            ? tx("Guardando…")
            : tx("Publicando…")
          : editando
            ? tx("Guardar cambios")
            : fotos.length === 0
              ? tx("Subí una foto para publicar")
              : tx("Publicar")}
      </button>
    </form>
  );
}
