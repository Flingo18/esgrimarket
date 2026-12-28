import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/server";

import { Crecimiento } from "./crecimiento";
import { FilaUsuario } from "./fila";
import { FilaSalaPendiente, type SalaPendiente } from "./salas";
import { FilaTorneoPendiente, type TorneoPendiente } from "./torneos";
import { nombreOrganizador } from "@/lib/torneos";

export const metadata: Metadata = { title: "Administración" };

export default async function PaginaAdmin({ searchParams }: PageProps<"/admin">) {
  const {
    sala: resultadoSala,
    torneo: resultadoTorneo,
    cuentas,
    tab: tabPedida,
  } = await searchParams;
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/ingresar");

  const { data: esAdmin } = await supabase.rpc("es_admin");
  // notFound y no un mensaje de "no tenés permiso": no hace falta confirmarle
  // a nadie que esta página existe.
  if (!esAdmin) notFound();

  // Con la clave de servicio porque los perfiles ajenos no se pueden leer con
  // la sesión propia, y los mails viven en el esquema de autenticación.
  const admin = crearClienteAdmin();

  const [{ data: usuarios }, { data: perfiles }, { count: publicaciones }] =
    await Promise.all([
      admin.auth.admin.listUsers({ perPage: 200 }),
      admin.from("perfiles").select("id, nombre, rol, rol_hasta, telefono_visible, suspendido"),
      admin.from("publicaciones").select("id", { count: "exact", head: true }),
    ]);

  const { count: correccionesPendientes } = await admin
    .from("correcciones")
    .select("id", { count: "exact", head: true })
    .eq("situacion", "pendiente");

  const { data: todosLosTorneos } = await admin
    .from("torneos")
    .select("id, nombre, fecha_inicio, fecha_fin, federacion, salas(nombre), propuesto_por")
    .eq("situacion", "aprobado")
    .order("fecha_inicio", { ascending: true, nullsFirst: false });

  const { data: todasLasSalas } = await admin
    .from("salas")
    .select("id, nombre, barrio, zona, lat, activa, situacion, propuesta_por")
    .eq("situacion", "aprobada")
    .order("nombre");

  const { data: torneosPendientes } = await admin
    .from("torneos")
    .select("id, nombre, federacion, salas(nombre), fecha_inicio, fecha_fin, cierre_inscripcion, lugar, contacto_inscripcion, notas, propuesto_por")
    .eq("situacion", "pendiente")
    .order("creado_en", { ascending: true });

  const { data: salasPendientes } = await admin
    .from("salas")
    .select("id, nombre, direccion, barrio, pais, federacion, zona, telefono, instagram, nota, lat, lng, propuesta_por")
    .eq("situacion", "pendiente")
    .order("creado_en", { ascending: true });

  const { data: publicacionesPorAutor } = await admin
    .from("publicaciones")
    .select("autor_id, situacion, creado_en");

  // Dos conteos y no uno: una cuenta con todo vencido tiene cero activas pero
  // no es lo mismo que una que nunca publicó, y es justo la diferencia que
  // hace falta para saber a quién escribirle.
  const activasPorAutor = new Map<string, number>();
  const totalPorAutor = new Map<string, number>();
  let totalActivas = 0;
  for (const p of publicacionesPorAutor ?? []) {
    totalPorAutor.set(p.autor_id, (totalPorAutor.get(p.autor_id) ?? 0) + 1);
    if (p.situacion === "activa") {
      activasPorAutor.set(p.autor_id, (activasPorAutor.get(p.autor_id) ?? 0) + 1);
      totalActivas += 1;
    }
  }

  // Dos tercios del calendario ya pasaron. Lo que se edita es lo que viene
  // — sobre todo fechas reprogramadas — así que eso va arriba y el archivo
  // queda plegado abajo.
  const hoy = new Date().toISOString().slice(0, 10);
  const terminado = (t: { fecha_inicio: string | null; fecha_fin: string | null }) => {
    const ultimo = t.fecha_fin ?? t.fecha_inicio;
    return ultimo !== null && ultimo < hoy;
  };

  const torneosProximos = (todosLosTorneos ?? []).filter((t) => !terminado(t));
  const torneosPasados = (todosLosTorneos ?? []).filter(terminado).reverse();

  const porId = new Map((perfiles ?? []).map((p) => [p.id, p]));
  const mailPorId = new Map(
    (usuarios?.users ?? []).map((u) => [u.id, u.email ?? "(sin mail)"]),
  );

  /**
   * Quién propuso algo, con enlace a su cuenta.
   *
   * El nombre suele estar vacío, así que cae al mail: lo que hace falta es
   * poder identificar a la persona y ver qué más cargó.
   */
  const quien = (id: string | null) => {
    if (!id) return null;
    const perfil = porId.get(id);
    return {
      id,
      etiqueta: perfil?.nombre?.trim() || mailPorId.get(id) || "cuenta borrada",
    };
  };

  const filas = (usuarios?.users ?? [])
    .map((u) => {
      const perfil = porId.get(u.id);
      return {
        id: u.id,
        email: u.email ?? "(sin mail)",
        nombre: perfil?.nombre ?? "",
        rol: (perfil?.rol ?? "regular") as "admin" | "pro" | "regular",
        telefono: perfil?.telefono_visible ?? null,
        suspendido: perfil?.suspendido ?? false,
        activas: activasPorAutor.get(u.id) ?? 0,
        publicaciones: totalPorAutor.get(u.id) ?? 0,
        alta: u.created_at,
      };
    })
    .sort((a, b) => (a.alta < b.alta ? 1 : -1));

  const porRol = (r: string) => filas.filter((f) => f.rol === r).length;

  // De 80 cuentas, las que publicaron alguna vez son un puñado. Encontrarlas
  // a ojo en una lista ordenada por fecha de alta no se puede.
  const conPublicaciones = filas.filter((f) => f.publicaciones > 0);
  const filtro =
    cuentas === "con" || cuentas === "sin" ? cuentas : "todas";
  const cuentasVisibles =
    filtro === "con"
      ? // Ordenadas por volumen: quien más publicó es a quien más conviene
        // mirar primero.
        [...conPublicaciones].sort((a, b) => b.publicaciones - a.publicaciones)
      : filtro === "sin"
        ? filas.filter((f) => f.publicaciones === 0)
        : filas;

  const FILTROS = [
    ["todas", "Todas", filas.length],
    ["con", "Con publicaciones", conPublicaciones.length],
    ["sin", "Sin ninguna", filas.length - conPublicaciones.length],
  ] as const;

  // La página era una sola columna de secciones apiladas: para llegar a las
  // cuentas había que pasar por todo el calendario. Cada una va en su solapa.
  const SOLAPAS = [
    { id: "resumen", nombre: "Resumen", pendientes: 0 },
    { id: "torneos", nombre: "Torneos", pendientes: torneosPendientes?.length ?? 0 },
    { id: "salas", nombre: "Salas", pendientes: salasPendientes?.length ?? 0 },
    { id: "cuentas", nombre: "Cuentas", pendientes: 0 },
  ] as const;

  // Después de aprobar algo, la acción vuelve a /admin con el resultado en la
  // query y sin solapa. Se deduce de ahí: si no, el cartel de "Sala aprobada"
  // aparecería sobre el resumen, lejos de lo que se acaba de aprobar.
  const solapa =
    typeof resultadoSala === "string"
      ? "salas"
      : typeof resultadoTorneo === "string"
        ? "torneos"
        : SOLAPAS.some((x) => x.id === tabPedida)
          ? (tabPedida as (typeof SOLAPAS)[number]["id"])
          : "resumen";

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Administración</h1>

      {/* El contador va en la solapa y no adentro: lo que espera aprobación
          hay que poder verlo sin entrar a buscarlo. */}
      <nav className="mt-5 flex flex-wrap gap-1 border-b border-borde">
        {SOLAPAS.map((x) => (
          <Link
            key={x.id}
            href={x.id === "resumen" ? "/admin" : `/admin?tab=${x.id}`}
            aria-current={x.id === solapa ? "page" : undefined}
            className={`-mb-px rounded-t-lg border-b-2 px-3 py-2 text-sm ${
              x.id === solapa
                ? "border-acento font-medium text-texto"
                : "border-transparent text-texto-suave hover:text-texto"
            }`}
          >
            {x.nombre}
            {x.pendientes > 0 && (
              <span className="ml-1.5 rounded-full bg-acento text-acento-texto text-xs px-1.5 py-0.5">
                {x.pendientes}
              </span>
            )}
          </Link>
        ))}
        {/* Página aparte: tiene sus propias consultas y no hace falta cargarlas acá. */}
        <Link
          href="/admin/desafios"
          className="-mb-px rounded-t-lg border-b-2 border-transparent px-3 py-2 text-sm text-texto-suave hover:text-texto"
        >
          Desafíos
        </Link>
      </nav>

      {typeof resultadoTorneo === "string" && (
        <p className="mt-4 rounded-lg border border-precio/40 bg-precio/10 px-3 py-2 text-sm text-precio">
          {resultadoTorneo === "aprobado"
            ? "Torneo aprobado. Ya está en el calendario."
            : resultadoTorneo === "guardado"
              ? "Cambios guardados."
              : resultadoTorneo === "borrado"
                ? "Torneo borrado."
                : "Torneo rechazado. No se publica."}
        </p>
      )}

      {typeof resultadoSala === "string" && (
        <p className="mt-4 rounded-lg border border-precio/40 bg-precio/10 px-3 py-2 text-sm text-precio">
          {resultadoSala === "aprobada"
            ? "Sala aprobada. Ya aparece en el mapa."
            : resultadoSala === "guardada"
              ? "Cambios guardados."
              : resultadoSala === "borrada"
                ? "Sala borrada."
                : "Sala rechazada. No se publica."}
        </p>
      )}

      {correccionesPendientes ? (
        <p className="mt-4 rounded-lg border border-acento/40 bg-acento-suave px-3 py-2 text-sm">
          Hay{" "}
          {correccionesPendientes === 1
            ? "una corrección propuesta"
            : `${correccionesPendientes} correcciones propuestas`}{" "}
          por la comunidad.{" "}
          <Link href="/correcciones" className="text-acento underline">
            Verlas
          </Link>
          {" — "}no hace falta que las mires: con tres avales se aplican solas.
        </p>
      ) : null}

      {solapa === "resumen" && (
        <>
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            ["Cuentas", filas.length],
            ["Pro", porRol("pro")],
            ["Publicaciones", publicaciones ?? 0],
            ["Activas", totalActivas],
          ].map(([label, valor]) => (
            <div
              key={String(label)}
              className="rounded-xl border border-borde bg-fondo-elevado p-3"
            >
              <p className="text-2xl font-semibold">{valor}</p>
              <p className="text-sm text-texto-suave">{label}</p>
            </div>
          ))}
        </div>

        <Crecimiento
          altas={(usuarios?.users ?? []).map((u) => u.created_at)}
          publicaciones={(publicacionesPorAutor ?? []).map((p) => p.creado_en)}
        />
        </>
      )}

      {solapa === "torneos" && torneosPendientes && torneosPendientes.length > 0 && (
        <>
          <h2 className="mt-10 text-lg font-semibold">
            Torneos esperando aprobación ({torneosPendientes.length})
          </h2>
          <ul className="mt-4 space-y-2">
            {(torneosPendientes as TorneoPendiente[]).map((t) => (
              <FilaTorneoPendiente
                key={t.id}
                torneo={t}
                quien={quien(t.propuesto_por)}
              />
            ))}
          </ul>
        </>
      )}

      {solapa === "salas" && salasPendientes && salasPendientes.length > 0 && (
        <>
          <h2 className="mt-10 text-lg font-semibold">
            Salas esperando aprobación ({salasPendientes.length})
          </h2>
          <p className="text-sm text-texto-suave mt-1">
            Propuestas por la comunidad. No aparecen en el mapa hasta que las
            apruebes.
          </p>
          <ul className="mt-4 space-y-2">
            {(salasPendientes as SalaPendiente[]).map((s) => (
              <FilaSalaPendiente key={s.id} sala={s} quien={quien(s.propuesta_por)} />
            ))}
          </ul>
        </>
      )}

      {solapa === "torneos" && (
        <>
        <div className="mt-10 flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold">
            Torneos ({torneosProximos.length})
          </h2>
          <div className="flex gap-4">
            <Link href="/admin/categorias" className="text-sm text-acento underline">
              Categorías
            </Link>
            <Link href="/torneos/proponer" className="text-sm text-acento underline">
              Agregar uno
            </Link>
          </div>
        </div>

        <ul className="mt-3 space-y-2">
          {torneosProximos.map((t) => (
            <FilaTorneo key={t.id} torneo={{ ...t, quien: quien(t.propuesto_por) }} />
          ))}
        </ul>

        {torneosPasados.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm text-texto-suave hover:text-texto">
              Ver los {torneosPasados.length} que ya pasaron
            </summary>
            <ul className="mt-3 space-y-2">
              {torneosPasados.map((t) => (
                <FilaTorneo key={t.id} torneo={{ ...t, quien: quien(t.propuesto_por) }} />
              ))}
            </ul>
          </details>
        )}
        </>
      )}

      {solapa === "salas" && (
        <>
        <div className="mt-10 flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold">
            Salas ({todasLasSalas?.length ?? 0})
          </h2>
          <Link href="/salas/proponer" className="text-sm text-acento underline">
            Agregar una
          </Link>
        </div>

        <ul className="mt-3 grid sm:grid-cols-2 gap-2">
          {(todasLasSalas ?? []).map((s) => (
            <li
              key={s.id}
              className="rounded-xl border border-borde bg-fondo-elevado p-3 flex items-center gap-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium truncate">{s.nombre}</p>
                <p className="text-xs text-texto-suave">
                  {s.barrio ?? "Sin barrio"}
                  {!s.lat && " · sin punto en el mapa"}
                  {!s.activa && " · oculta"}
                  {" · "}
                  {quien(s.propuesta_por) ? (
                    <Link
                      href={`/admin/usuarios/${s.propuesta_por}`}
                      className="text-acento underline"
                    >
                      {quien(s.propuesta_por)!.etiqueta}
                    </Link>
                  ) : (
                    "cargada en la importación"
                  )}
                </p>
              </div>
              <Link
                href={`/admin/salas/${s.id}`}
                className="shrink-0 rounded-lg border border-borde px-3 py-1.5 text-sm hover:border-acento"
              >
                Editar
              </Link>
            </li>
          ))}
        </ul>
        </>
      )}

      {solapa === "cuentas" && (
        <>
        <h2 className="mt-10 text-lg font-semibold">Cuentas</h2>
        <p className="text-sm text-texto-suave mt-1">
          <strong className="text-texto">Pro</strong> puede publicar hasta 200
          artículos y cargar stock. <strong className="text-texto">Regular</strong>{" "}
          publica de a una unidad, hasta 5 activas.
        </p>

        {/* El filtro conserva la solapa: sin eso, filtrar volvía al resumen. */}
        <div className="mt-4 flex flex-wrap gap-2">
          {FILTROS.map(([clave, etiqueta, n]) => (
            <Link
              key={clave}
              href={
                clave === "todas"
                  ? "/admin?tab=cuentas"
                  : `/admin?tab=cuentas&cuentas=${clave}`
              }
              className={`rounded-lg border px-3 py-1.5 text-sm ${
                filtro === clave
                  ? "border-acento bg-acento text-acento-texto"
                  : "border-borde hover:border-acento"
              }`}
            >
              {etiqueta} ({n})
            </Link>
          ))}
        </div>

        {cuentasVisibles.length === 0 ? (
          <p className="mt-4 rounded-lg border border-borde bg-fondo-sutil px-3 py-3 text-sm text-texto-suave">
            Ninguna cuenta queda en este filtro.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {cuentasVisibles.map((f) => (
              <FilaUsuario key={f.id} usuario={f} esUnoMismo={f.id === user.id} />
            ))}
          </ul>
        )}
        </>
      )}
    </div>
  );
}

function FilaTorneo({
  torneo,
}: {
  torneo: {
    id: string;
    nombre: string;
    fecha_inicio: string | null;
    federacion: string | null;
    salas: { nombre: string } | null;
    quien: { id: string; etiqueta: string } | null;
  };
}) {
  return (
    <li className="rounded-xl border border-borde bg-fondo-elevado p-3 flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-medium truncate">{torneo.nombre}</p>
        <p className="text-xs text-texto-suave">
          {torneo.fecha_inicio ?? "sin fecha"}
          {" · "}
          {nombreOrganizador(torneo.federacion, torneo.salas?.nombre)}
          {" · "}
          {/* Lo recibía y no lo mostraba: en los pendientes se veía quién lo
              cargó y en la lista de aprobados se perdía. */}
          {torneo.quien ? (
            <Link
              href={`/admin/usuarios/${torneo.quien.id}`}
              className="text-acento underline"
            >
              {torneo.quien.etiqueta}
            </Link>
          ) : (
            "cargado en la importación"
          )}
        </p>
      </div>
      <Link
        href={`/admin/torneos/${torneo.id}`}
        className="shrink-0 rounded-lg border border-borde px-3 py-1.5 text-sm hover:border-acento"
      >
        Editar
      </Link>
    </li>
  );
}
