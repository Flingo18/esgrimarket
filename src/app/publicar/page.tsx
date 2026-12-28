import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { piezaDesdeURL } from "@/lib/agrupar";
import { zonaDePais } from "@/lib/geo";
import { crearClienteServidor } from "@/lib/supabase/server";

import { FormularioPublicar } from "./formulario";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await traductor();
  return { title: tx("Publicar") };
}

export default async function PaginaPublicar({ searchParams }: PageProps<"/publicar">) {
  const tx = await traductor();
  const { categoria, tipo } = await searchParams;
  // Quien viene de un hueco del álbum ya dijo qué tiene.
  const pieza = piezaDesdeURL(categoria, tipo);

  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const destino = pieza
      ? `/publicar?categoria=${pieza.categoria}&tipo=${pieza.tipo}`
      : "/publicar";
    redirect(`/ingresar?next=${encodeURIComponent(destino)}`);
  }

  // El teléfono se pide una sola vez: si ya está, el formulario lo muestra
  // cargado y la persona no lo vuelve a escribir en cada publicación.
  const [{ data: perfil }, { data: salas }, { count: activas }, { data: puedeStock }] =
    await Promise.all([
    supabase
      .from("perfiles")
      .select("telefono_visible, zonas_entrega, barrio")
      .eq("id", user.id)
      .single(),
    supabase.from("salas").select("id, nombre, barrio").order("nombre"),
    supabase
      .from("publicaciones")
      .select("id", { count: "exact", head: true })
      .eq("autor_id", user.id)
      .eq("situacion", "activa"),
    // Lo decide la base, no la interfaz: acá sólo se pregunta para saber si
    // mostrar el campo.
    supabase.rpc("puede_cargar_stock"),
  ]);

  // Habilita el link de contacto en lugar del WhatsApp. La acción del
  // servidor y la policy de la tabla lo vuelven a exigir: esto es sólo para
  // no mostrar un campo que después sería rechazado.
  const { data: esAdmin } = await supabase.rpc("es_admin");

  const { data: limiteCupo } = await supabase.rpc("limite_efectivo", {
    usuario: user.id,
  });

  // Sin zonas en el perfil, el país sale de la conexión: es sólo lo que viene
  // elegido, se puede cambiar.
  const zonaDeConexion = zonaDePais((await headers()).get("x-vercel-ip-country"));

  const limite = limiteCupo ?? 5;
  const usadas = activas ?? 0;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-4xl font-black tracking-[-0.02em]">{tx("Publicar")}</h1>
      <p className="mt-1 text-texto-suave">
        {tx("Tenés")} {usadas} {tx("de")} {limite} {tx("publicaciones activas.")}
        {usadas >= limite &&
          tx(" Marcá alguna como vendida para liberar lugar.")}
      </p>

      <div className="mt-8">
        <FormularioPublicar
          telefonoGuardado={perfil?.telefono_visible ?? ""}
          salas={salas ?? []}
          pieza={pieza}
          puedeCargarStock={puedeStock ?? false}
          esAdmin={esAdmin ?? false}
          zonasDelPerfil={perfil?.zonas_entrega ?? []}
          zonaDeConexion={zonaDeConexion}
        />
      </div>
    </div>
  );
}
