import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import { marcarVendida, reactivar, renovar } from "@/acciones/publicar";
import { BotonBorrar } from "@/components/boton-borrar";
import { Precio } from "@/components/precio";
import { obtenerCotizacion } from "@/lib/dolar";
import { urlFoto } from "@/lib/publicaciones";
import { hayQueRenovar } from "@/lib/renovar";
import { crearClienteServidor } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await traductor();
  return { title: tx("Mis publicaciones") };
}

const SITUACIONES: Record<string, { label: string; clase: string }> = {
  activa: { label: "Activa", clase: "bg-acento-suave text-acento" },
  vendida: { label: "Vendida", clase: "bg-fondo-sutil text-texto-suave" },
  // "Pausada" sonaba a algo que la persona decidió, y es al revés: este estado
  // sólo lo escribe la baja de moderación. Va en alerta y con el nombre de lo
  // que pasó de verdad.
  pausada: { label: "Bajada", clase: "bg-alerta/10 text-alerta" },
  // Vencida va en color de alerta y no en gris: "vendida" es algo que la
  // persona decidió, "vencida" es algo que le pasó sin enterarse, y son las
  // únicas que puede recuperar.
  vencida: { label: "Vencida", clase: "bg-alerta/10 text-alerta" },
};

const BOTON =
  "rounded-lg border border-borde px-3 py-1.5 text-sm hover:border-acento";

function diasRestantes(vence: string): number {
  return Math.ceil((new Date(vence).getTime() - Date.now()) / 86_400_000);
}

export default async function MisPublicaciones({
  searchParams,
}: PageProps<"/mis-publicaciones">) {
  const tx = await traductor();
  const { error } = await searchParams;
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Se le pasa el destino al login porque a esta pantalla se llega desde los
  // mails de vencimiento: sin esto, quien tenga la sesión caducada ingresa y
  // aparece en la home, sin la publicación que lo trajo hasta acá.
  if (!user) redirect("/ingresar?next=%2Fmis-publicaciones");

  const [{ data: publicaciones }, { data: limiteCupo }, cotizacion] = await Promise.all([
    supabase
      .from("publicaciones")
      .select(
        "id, titulo, moneda_base, monto, situacion, vence_en, contactos, creado_en, renovada_en, es_oficial, fotos(path, orden)",
      )
      .eq("autor_id", user.id)
      .order("creado_en", { ascending: false }),
    supabase.rpc("limite_efectivo", { usuario: user.id }),
    obtenerCotizacion(),
  ]);

  const lista = publicaciones ?? [];
  const activas = lista.filter((p) => p.situacion === "activa").length;
  const sinFoto = lista.filter(
    (p) => p.situacion === "activa" && p.fotos.length === 0,
  ).length;
  const vencidas = lista.filter((p) => p.situacion === "vencida").length;
  const limite = limiteCupo ?? 5;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{tx("Mis publicaciones")}</h1>
        <Link
          href="/publicar"
          className="rounded-lg bg-acento text-acento-texto text-sm font-medium px-4 py-2 hover:opacity-90"
        >
          {tx("Publicar")}
        </Link>
      </div>

      <p className="mt-1 text-texto-suave">
        {activas} {tx("de")} {limite} {tx("activas.")}
        {activas >= limite && tx(" Marcá alguna como vendida para liberar lugar.")}
      </p>

      {sinFoto > 0 && (
        <p className="mt-4 rounded-lg border border-alerta/40 bg-alerta/10 px-3 py-2 text-sm text-alerta">
          {sinFoto === 1
            ? tx("Tenés una publicación sin foto y no se está mostrando.")
            : tx("Tenés {0} publicaciones sin foto y no se están mostrando.", sinFoto)}{" "}
          {tx("Subiles una y vuelven al listado.")}
        </p>
      )}

      {vencidas > 0 && (
        <p className="mt-4 rounded-lg border border-alerta/40 bg-alerta/10 px-3 py-2 text-sm text-alerta">
          {vencidas === 1
            ? tx("Tenés una publicación vencida y ya no se muestra.")
            : tx("Tenés {0} publicaciones vencidas y ya no se muestran.", vencidas)}{" "}
          {tx("Si seguís vendiendo, volvé a publicarlas y quedan otros 45 días.")}
        </p>
      )}

      {typeof error === "string" && (
        <p className="mt-4 rounded-lg border border-alerta/40 bg-alerta/10 px-3 py-2 text-sm text-alerta">
          {tx(error)}
        </p>
      )}

      {lista.length === 0 ? (
        <div className="mt-16 text-center">
          <p className="text-lg font-medium">{tx("Todavía no publicaste nada")}</p>
          <Link
            href="/publicar"
            className="inline-block mt-5 rounded-lg bg-acento text-acento-texto font-medium px-5 py-2.5 hover:opacity-90"
          >
            {tx("Publicar algo")}
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {lista.map((p) => {
            const foto = [...p.fotos].sort((a, b) => a.orden - b.orden)[0];
            const situacion = SITUACIONES[p.situacion] ?? SITUACIONES.activa;
            const dias = diasRestantes(p.vence_en);
            // El cron corre una vez por día, así que hay una ventana de hasta
            // 24 h en la que la publicación sigue figurando como activa pero
            // el sitio ya la esconde: la regla de lectura exige `vence_en >
            // now()`. Sin esto la pantalla diría "Activa" sobre algo que no
            // ve nadie.
            const caduca = p.situacion === "vencida" || dias <= 0;
            const vieja = hayQueRenovar(p);

            return (
              <li
                key={p.id}
                // Ancla para que el link de los mails de vencimiento caiga
                // sobre la publicación y no al principio de la lista.
                id={`p-${p.id}`}
                className={`rounded-xl border ${vieja ? "border-alerta" : "border-borde"} bg-fondo-elevado p-3 flex gap-3 scroll-mt-4 target:border-acento`}
              >
                <div className="relative size-20 shrink-0 rounded-lg overflow-hidden bg-fondo-sutil">
                  {foto ? (
                    <Image
                      src={urlFoto(foto.path)}
                      alt={p.titulo}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 grid place-items-center text-xs text-texto-suave">
                      {tx("Sin foto")}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-2">
                    <Link href={`/p/${p.id}`} className="font-medium hover:text-acento">
                      {p.titulo}
                    </Link>
                    <span
                      className={`shrink-0 text-xs rounded-md px-1.5 py-0.5 ${situacion.clase}`}
                    >
                      {tx(situacion.label)}
                    </span>
                    {/* Sin esto la publicación desaparece del sitio y quien
                        la cargó no tiene forma de enterarse de por qué. */}
                    {!foto && p.situacion === "activa" && (
                      <span className="shrink-0 text-xs rounded-md px-1.5 py-0.5 border border-alerta text-alerta">
                        {tx("No se muestra")}
                      </span>
                    )}
                  </div>

                  <div className="mt-1">
                    <Precio
                      monto={p.monto}
                      monedaBase={p.moneda_base}
                      cotizacion={cotizacion}
                    />
                  </div>

                  {!foto && p.situacion === "activa" && (
                    <p className="mt-1 text-xs text-alerta">
                      {tx("Le falta la foto. Nadie la ve hasta que subas una: las publicaciones sin foto no se muestran.")}
                    </p>
                  )}

                  {/* Una bajada también puede tener la fecha pasada, pero el
                      motivo por el que no se ve es la baja, no el
                      vencimiento, y no tiene el botón que este texto nombra. */}
                  {caduca &&
                    p.situacion !== "vendida" &&
                    p.situacion !== "pausada" && (
                      <p className="mt-1 text-xs text-alerta">
                        {tx("Venció y ya no se muestra. Si seguís vendiéndola, tocá “Volver a publicar” y queda otros 45 días.")}
                      </p>
                    )}

                  {vieja && !caduca && (
                    <p className="mt-1 text-sm font-medium text-alerta">
                      {tx("Lleva más de 45 días publicada. ¿La seguís vendiendo? Renovala, o marcala como vendida.")}
                    </p>
                  )}

                  {p.situacion === "pausada" && (
                    <p className="mt-1 text-xs text-alerta">
                      {tx("La bajó la administración y ya no se muestra. Escribinos si te parece que fue un error.")}
                    </p>
                  )}

                  <p className="mt-1 text-xs text-texto-suave">
                    {p.contactos === 0
                      ? tx("Nadie la consultó todavía")
                      : tx("{0} {1} por WhatsApp", p.contactos, p.contactos === 1 ? tx("consulta") : tx("consultas"))}
                    {caduca &&
                      p.situacion !== "vendida" &&
                      (dias === 0
                        ? tx(" · venció hoy")
                        : tx(" · venció hace {0} {1}", -dias, dias === -1 ? tx("día") : tx("días")))}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {vieja && !caduca && (
                      <form action={renovar}>
                        <input type="hidden" name="id" value={p.id} />
                        <button
                          type="submit"
                          className="rounded-lg bg-acento text-acento-texto px-3 py-1.5 text-sm font-medium hover:opacity-90"
                        >
                          {tx("Renovar")}
                        </button>
                      </form>
                    )}

                    <Link href={`/p/${p.id}/editar`} className={BOTON}>
                      {tx("Editar")}
                    </Link>

                    {p.situacion === "activa" ? (
                      <form action={marcarVendida}>
                        <input type="hidden" name="id" value={p.id} />
                        <button type="submit" className={BOTON}>
                          {tx("Marcar vendida")}
                        </button>
                      </form>
                    ) : p.situacion === "pausada" ? (
                      /* Sin botón: la bajó la administración y volver a
                         publicarla está bloqueado en la acción y en la base.
                         Dibujarlo sería ofrecer algo que falla al tocarlo. */
                      null
                    ) : (
                      <form action={reactivar}>
                        <input type="hidden" name="id" value={p.id} />
                        <button type="submit" className={BOTON}>
                          {tx("Volver a publicar")}
                        </button>
                      </form>
                    )}

                    <BotonBorrar id={p.id} clase={BOTON} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
