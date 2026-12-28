"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { avisarCoincidencia } from "@/lib/avisos";
import { contactoPermitido, hostDe, hostsPermitidos } from "@/lib/contacto-externo";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { formatearARS, formatearUSD } from "@/lib/dolar";

import type { NuevaFila } from "@/lib/supabase/database.types";
import { esZonaEntrega, paisDeZonas } from "@/lib/geo";
import { crearClienteServidor } from "@/lib/supabase/server";
import { PAIS_POR_DEFECTO, esPais, normalizarTelefono, type PaisId } from "@/lib/whatsapp";
import {
  ESTADOS,
  MANOS,
  MONEDAS,
  NIVELES_PROTECCION,
  TIPOS_POR_CATEGORIA,
  anioMaximo,
  ANIO_MINIMO,
  metaTipo,
  type Categoria,
} from "@/lib/taxonomy";

export type EstadoPublicacion = { error?: string; campo?: string };

const CATEGORIAS_VALIDAS = Object.keys(TIPOS_POR_CATEGORIA) as Categoria[];

type Campos = Omit<NuevaFila<"publicaciones">, "autor_id">;

/**
 * Valida el formulario y devuelve las columnas listas para guardar.
 *
 * La comparten el alta y la edición: si estuviera duplicada, tarde o temprano
 * una de las dos aceptaría algo que la otra rechaza.
 */
function parsear(datos: FormData): { error: EstadoPublicacion } | { campos: Campos } {
  const texto = (k: string) => {
    const v = datos.get(k);
    return typeof v === "string" && v.trim() ? v.trim() : null;
  };

  const categoria = texto("categoria") as Categoria | null;
  if (!categoria || !CATEGORIAS_VALIDAS.includes(categoria)) {
    return { error: { error: "Elegí una categoría.", campo: "categoria" } };
  }

  const tipo = texto("tipo");
  const meta = tipo ? metaTipo(categoria, tipo) : null;
  if (!tipo || !meta) {
    return { error: { error: "Elegí qué es lo que estás publicando.", campo: "tipo" } };
  }

  const titulo = texto("titulo");
  if (!titulo || titulo.length < 3 || titulo.length > 90) {
    return { error: { error: "El título va entre 3 y 90 caracteres.", campo: "titulo" } };
  }

  // Sólo se aceptan armas que este tipo admite: así no entra un "lamé de
  // espada", que no existe.
  const armas = datos
    .getAll("armas")
    .map(String)
    .filter((a) => (meta.armas as readonly string[]).includes(a));

  if (armas.length === 0) {
    return { error: { error: "Marcá para qué arma sirve.", campo: "armas" } };
  }

  const estado = texto("estado");
  if (!estado || !(estado in ESTADOS)) {
    return { error: { error: "Elegí en qué estado está.", campo: "estado" } };
  }

  const moneda = texto("moneda_base");
  if (!moneda || !(moneda in MONEDAS)) {
    return { error: { error: "Elegí la moneda.", campo: "moneda_base" } };
  }

  const monto = Number(texto("monto")?.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(monto) || monto <= 0) {
    return { error: { error: "Poné un precio válido.", campo: "monto" } };
  }

  const zonas = datos.getAll("zonas").map(String).filter(esZonaEntrega);
  if (zonas.length === 0) {
    return { error: { error: "Marcá al menos una zona de entrega.", campo: "zonas" } };
  }
  const pais = paisDeZonas(zonas);
  if (pais !== "AR" && zonas.length > 1) {
    return { error: { error: "Elegí un solo país de entrega.", campo: "zonas" } };
  }
  // "Pesos" son los argentinos, y se convierten al blue: afuera confunden.
  if (pais !== "AR" && moneda !== "USD") {
    return { error: { error: "Fuera de Argentina el precio va en dólares.", campo: "moneda_base" } };
  }

  // El permiso real lo aplica el trigger de la base; acá sólo se valida que
  // sea un número sensato. Si alguien manda 50 sin tener plan, Postgres lo
  // rechaza con un mensaje que explica por qué.
  const unidades = Math.trunc(Number(texto("unidades") ?? "1"));
  if (!Number.isFinite(unidades) || unidades < 1 || unidades > 999) {
    return { error: { error: "Las unidades van entre 1 y 999.", campo: "unidades" } };
  }

  const anioTexto = texto("anio");
  const anio = anioTexto ? Number(anioTexto) : null;
  if (anio !== null && (anio < ANIO_MINIMO || anio > anioMaximo())) {
    return {
      error: { error: `El año va entre ${ANIO_MINIMO} y ${anioMaximo()}.`, campo: "anio" },
    };
  }

  const mano = texto("mano");
  const nivel = texto("nivel_proteccion");

  // Las coordenadas llegan ya difuminadas desde el navegador: el punto exacto
  // no sale nunca del dispositivo de la persona.
  const lat = texto("lat_aprox");
  const lng = texto("lng_aprox");

  return {
    campos: {
      titulo,
      descripcion: texto("descripcion") ?? "",
      categoria,
      tipo,
      armas_compatibles: armas,
      es_electrica:
        meta.electricidad === "siempre"
          ? true
          : meta.electricidad === "nunca"
            ? false
            : datos.get("es_electrica") === "si",
      empunadura: texto("empunadura"),
      talle: texto("talle"),
      nivel_proteccion: nivel && nivel in NIVELES_PROTECCION ? nivel : null,
      mano: mano && mano in MANOS ? mano : null,
      marca: texto("marca"),
      anio,
      estado,
      moneda_base: moneda,
      monto,
      unidades,
      zonas,
      barrio: texto("barrio")?.slice(0, 80) ?? null,
      lat_aprox: lat ? Number(lat) : null,
      lng_aprox: lng ? Number(lng) : null,
      sala_entrega_id: texto("sala_entrega_id"),
    },
  };
}

/**
 * Valida el link de contacto que reemplaza a WhatsApp.
 *
 * El constraint de la tabla rechaza lo mismo, pero un error de Postgres no le
 * dice a nadie qué corregir. Se exige https porque este link se abre desde
 * nuestro dominio: mandar gente a http es regalarle la sesión a cualquiera
 * que esté en el medio de la red.
 */
function parsearUrlContacto(
  datos: FormData,
): { error: EstadoPublicacion } | { valor: string | null } {
  const crudo = datos.get("url_contacto");
  const texto = typeof crudo === "string" ? crudo.trim() : "";
  if (!texto) return { valor: null };

  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return {
      error: { error: "El link de contacto no es una dirección válida.", campo: "url_contacto" },
    };
  }

  if (url.protocol !== "https:") {
    return {
      error: { error: "El link tiene que empezar con https://", campo: "url_contacto" },
    };
  }

  if (texto.length < 12 || texto.length > 500) {
    return {
      error: { error: "El link va entre 12 y 500 caracteres.", campo: "url_contacto" },
    };
  }

  // El dominio tiene que estar habilitado. Guardar uno que no lo está sería
  // peor que rechazarlo: el botón diría "Pedir por formulario" y el redirect
  // mandaría igual a WhatsApp, porque se vuelve a validar al salir.
  if (!contactoPermitido(texto)) {
    return {
      error: {
        error:
          `El dominio ${hostDe(texto) ?? "de ese link"} no está habilitado. ` +
          `Por ahora sólo: ${hostsPermitidos().join(", ")}.`,
        campo: "url_contacto",
      },
    };
  }

  return { valor: texto };
}

/** Guarda el teléfono en el perfil, o avisa si todavía no hay ninguno. */
async function asegurarTelefono(
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>,
  userId: string,
  crudo: string | null,
  pais: PaisId = PAIS_POR_DEFECTO,
): Promise<EstadoPublicacion | null> {
  if (crudo) {
    const tel = normalizarTelefono(crudo, pais);
    if (!tel.ok) return { error: tel.error, campo: "telefono" };

    await supabase
      .from("perfiles")
      .update({ telefono_e164: tel.e164, telefono_visible: tel.visible })
      .eq("id", userId);
    return null;
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("telefono_e164")
    .eq("id", userId)
    .single();

  if (!perfil?.telefono_e164) {
    return {
      error: "Necesitamos tu WhatsApp para que te puedan contactar.",
      campo: "telefono",
    };
  }
  return null;
}

export async function crearPublicacion(
  _previo: EstadoPublicacion,
  datos: FormData,
): Promise<EstadoPublicacion> {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que ingresar para publicar." };

  // Sin foto una publicación no se mira: la gente saltea las tarjetas vacías.
  // Se exige al crear y no al editar, para no dejar trabadas las que ya están.
  const fotosNuevas = datos.getAll("fotos").map(String).filter(Boolean);
  if (fotosNuevas.length === 0) {
    return { error: "Subí al menos una foto: sin foto no se puede publicar.", campo: "fotos" };
  }

  const parsed = parsear(datos);
  if ("error" in parsed) return parsed.error;

  const paisCrudo = datos.get("pais");
  const falta = await asegurarTelefono(
    supabase,
    user.id,
    typeof datos.get("telefono") === "string" ? String(datos.get("telefono")).trim() : null,
    esPais(paisCrudo) ? paisCrudo : PAIS_POR_DEFECTO,
  );
  if (falta) return falta;

  // Mismo criterio que al editar: la columna sólo se manda si quien publica
  // es admin. Para el resto ni viaja, así que el botón sigue siendo WhatsApp.
  const { data: esAdmin } = await supabase.rpc("es_admin");
  let campos = parsed.campos;
  if (esAdmin) {
    const link = parsearUrlContacto(datos);
    if ("error" in link) return link.error;
    campos = { ...campos, url_contacto: link.valor };
  }

  const { data: creada, error } = await supabase
    .from("publicaciones")
    .insert({ ...campos, autor_id: user.id, en_instagram: datos.get("en_instagram") === "on" })
    .select("id")
    .single();

  if (error) {
    // P0001 es el límite de publicaciones activas: el mensaje del trigger ya
    // explica qué hacer, así que se muestra tal cual.
    if (error.code === "P0001") return { error: error.message };
    console.error("Error creando publicación:", error);
    return { error: "No pudimos publicar. Probá de nuevo." };
  }

  await supabase
    .from("fotos")
    .insert(
      fotosNuevas.map((path, orden) => ({ publicacion_id: creada.id, path, orden })),
    );

  // Los avisos van después de responder: publicar no puede quedar esperando a
  // que salgan los mails, ni fallar si el servidor de correo no contesta.
  after(async () => {
    await avisarACoincidencias(
      creada.id,
      parsed.campos.titulo,
      parsed.campos.moneda_base,
      parsed.campos.monto,
    );
  });

  revalidatePath("/");
  revalidatePath("/mis-publicaciones");
  redirect(`/p/${creada.id}`);
}

/**
 * Avisa a quienes tenían guardada una búsqueda que coincide.
 *
 * Corre con la clave de servicio porque tiene que leer búsquedas ajenas, cosa
 * que ninguna sesión puede hacer. Los errores se registran y nada más: un
 * aviso que no sale no puede afectar a la publicación, que ya está creada.
 */
async function avisarACoincidencias(
  id: string,
  titulo: string,
  moneda: string,
  monto: number,
) {
  try {
    const admin = crearClienteAdmin();
    const { data: destinatarios, error } = await admin.rpc("destinatarios_de_aviso", {
      pub_id: id,
    });

    if (error || !destinatarios?.length) return;

    const url = `${process.env.NEXT_PUBLIC_SITE_URL}/p/${id}`;
    const precio = moneda === "USD" ? formatearUSD(monto) : formatearARS(monto);

    for (const d of destinatarios) {
      const salio = await avisarCoincidencia({
        para: d.email,
        queBuscaba: d.texto,
        titulo,
        precio,
        url,
      });
      if (salio) {
        await admin.rpc("sumar_aviso", { busqueda: d.busqueda_id });
      }
    }
  } catch (e) {
    console.error("Error avisando coincidencias:", e);
  }
}

export async function actualizarPublicacion(
  _previo: EstadoPublicacion,
  datos: FormData,
): Promise<EstadoPublicacion> {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que ingresar." };

  const id = String(datos.get("id") ?? "");
  if (!id) return { error: "Falta la publicación a editar." };

  const parsed = parsear(datos);
  if ("error" in parsed) return parsed.error;

  // El link de contacto se lee sólo si quien edita es admin. Para cualquier
  // otro ni se manda la columna, así que un campo agregado a mano en el
  // navegador no cambia nada: la policy de la tabla lo rechazaría igual.
  const { data: esAdmin } = await supabase.rpc("es_admin");
  let campos = parsed.campos;
  if (esAdmin) {
    const link = parsearUrlContacto(datos);
    if ("error" in link) return link.error;
    campos = { ...campos, url_contacto: link.valor };
  }

  // El .eq('autor_id') es redundante con la política RLS, pero deja explícito
  // en el código que acá nadie edita lo ajeno.
  const { error } = await supabase
    .from("publicaciones")
    .update({ ...campos, en_instagram: datos.get("en_instagram") === "on" })
    .eq("id", id)
    .eq("autor_id", user.id);

  if (error) {
    console.error("Error actualizando publicación:", error);
    return { error: "No pudimos guardar los cambios." };
  }

  // Fotos nuevas agregadas durante la edición.
  const rutas = datos.getAll("fotos").map(String).filter(Boolean);
  if (rutas.length > 0) {
    const { data: existentes } = await supabase
      .from("fotos")
      .select("path")
      .eq("publicacion_id", id);

    const yaEstan = new Set((existentes ?? []).map((f) => f.path));
    const nuevas = rutas.filter((r) => !yaEstan.has(r));

    if (nuevas.length > 0) {
      await supabase.from("fotos").insert(
        nuevas.map((path, i) => ({
          publicacion_id: id,
          path,
          orden: yaEstan.size + i,
        })),
      );
    }
  }

  revalidatePath("/");
  revalidatePath("/mis-publicaciones");
  revalidatePath(`/p/${id}`);
  redirect(`/p/${id}`);
}

/** Marcar como vendida libera un lugar del cupo. */
export async function marcarVendida(datos: FormData) {
  const supabase = await crearClienteServidor();
  const id = String(datos.get("id") ?? "");
  await supabase.from("publicaciones").update({ situacion: "vendida" }).eq("id", id);
  revalidatePath("/", "layout");
  revalidatePath("/mis-publicaciones");
}

/** "La sigo vendiendo": deja de pedirle que la renueve por otros 45 días. */
export async function renovar(datos: FormData) {
  const supabase = await crearClienteServidor();
  const id = String(datos.get("id") ?? "");
  await supabase
    .from("publicaciones")
    .update({ renovada_en: new Date().toISOString() })
    .eq("id", id)
    .eq("situacion", "activa");
  // El aviso rojo está en el encabezado, o sea en todas las páginas.
  revalidatePath("/", "layout");
}

/**
 * Vuelve a poner en venta. Puede fallar por el límite de publicaciones
 * activas, y ahí el trigger devuelve el mensaje que explica qué hacer.
 */
export async function reactivar(datos: FormData) {
  const supabase = await crearClienteServidor();
  const id = String(datos.get("id") ?? "");

  // `pausada` la escribe únicamente `bajarPublicacion`, la baja de
  // moderación: no hay ningún otro camino en el código que ponga ese estado,
  // así que acá equivale a "la bajó un admin". Sin esta guarda el dueño la
  // revivía con un clic desde /mis-publicaciones y con 45 días nuevos, o sea
  // que la baja no servía para nada.
  //
  // La regla también está en la base, en el trigger `pub_no_revivir_baja`
  // (supabase/arreglos-de-seguridad.sql), porque la política de RLS deja al
  // dueño editar su propia fila y esta acción no es el único camino hasta ella.
  const { data: actual } = await supabase
    .from("publicaciones")
    .select("situacion")
    .eq("id", id)
    .single();

  if (actual?.situacion === "pausada") {
    redirect(
      `/mis-publicaciones?error=${encodeURIComponent(
        "Esta publicación la bajó la administración, así que no se puede volver a publicar. Escribinos si te parece que fue un error.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("publicaciones")
    .update({
      situacion: "activa",
      // Reactivar sin renovar la fecha la dejaría vencer de nuevo enseguida.
      vence_en: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString(),
      // Empieza un ciclo nuevo, así que los avisos del ciclo anterior ya no
      // valen. Sin esto el cron, que sólo avisa a quien tiene la marca en
      // null, no volvería a escribirle a esta publicación nunca más: se
      // caería del sitio en silencio en cada renovación.
      aviso_por_vencer_en: null,
      aviso_vencida_en: null,
      renovada_en: new Date().toISOString(),
    })
    .eq("id", id);

  revalidatePath("/");
  revalidatePath("/mis-publicaciones");
  if (error) redirect(`/mis-publicaciones?error=${encodeURIComponent(error.message)}`);
}

/**
 * Borra la publicación y sus fotos del storage.
 *
 * Las filas de `fotos` se van solas por el ON DELETE CASCADE, pero los
 * archivos del bucket no: sin esto quedarían huérfanos ocupando el giga
 * gratuito para siempre.
 */
export async function borrarPublicacion(datos: FormData) {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const id = String(datos.get("id") ?? "");

  const { data: fotos } = await supabase
    .from("fotos")
    .select("path")
    .eq("publicacion_id", id);

  if (fotos && fotos.length > 0) {
    await supabase.storage.from("fotos").remove(fotos.map((f) => f.path));
  }

  await supabase.from("publicaciones").delete().eq("id", id).eq("autor_id", user.id);

  revalidatePath("/");
  revalidatePath("/mis-publicaciones");
}
