import Link from "next/link";
import { redirect } from "next/navigation";
import { Aviso, Chapa, estiloBoton, Tarjeta, Vacio } from "@/components/desafios/ui";
import { requerirCompetidor, usuarioActual } from "@/lib/desafios/datos";
import { type Desafio, enEspera, enRiesgo, faltaParaSubir, meToca } from "@/lib/desafios/tipos";
import { TEXTOS } from "@/lib/desafios/textos";
import { ANCHO, FilaDesafio } from "./partes";

/** Lo pendiente primero; después cómo viene cada esgrimista de la cuenta. */
export default async function MisDesafiosPage() {
  // Sin cuenta, lo que hay para ver es el ranking: explica de qué se trata.
  if (!(await usuarioActual())) redirect("/desafios/ranking");
  const { competidores, desafios } = await requerirCompetidor();
  const t = TEXTOS;
  const td = t.desafios;
  const varios = competidores.length > 1;
  const nombre = (id: string) => (varios ? competidores.find((c) => c.id === id)?.nombre : undefined);
  const lista = (ds: Desafio[]) => (
    <ul className="divide-y divide-borde">
      {ds.map((d) => (
        <FilaDesafio key={d.id + d.yo_id} d={d} quien={nombre(d.yo_id)} t={t} />
      ))}
    </ul>
  );
  const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" });
  const pendientes = desafios.filter(meToca);
  const espera = desafios.filter(enEspera);
  const terminados = desafios.filter((d) => !meToca(d) && !enEspera(d));

  return (
    <div className={ANCHO}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl sm:text-5xl font-black leading-none tracking-[-0.02em]">{td.nav.inicio}</h1>
        <div className="flex flex-wrap gap-3">
          <Link href="/desafios/rivales" className={estiloBoton()}>
            {td.inicio.buscarRival}
          </Link>
          <Link href="/desafios/reloj" className={estiloBoton("secundario")}>
            {td.reloj.titulo}
          </Link>
        </div>
      </div>

      <Tarjeta titulo={td.inicio.teToca}>
        {pendientes.length > 0 ? lista(pendientes) : <Vacio>{desafios.length === 0 ? td.inicio.sinDesafios : td.inicio.nadaPendiente}</Vacio>}
      </Tarjeta>
      {espera.length > 0 && <Tarjeta titulo={td.inicio.esperando}>{lista(espera)}</Tarjeta>}

      {competidores.map((c) => (
        <Tarjeta
          key={c.id}
          titulo={`${c.nombre} ${c.apellido}`}
          acciones={c.suspendido ? <Chapa tono="rojo">{td.inicio.suspendido}</Chapa> : <Chapa tono="azul">{td.categorias[c.categoria]}</Chapa>}
        >
          {enRiesgo(c, desafios, hoy) && <Aviso>{td.inicio.enRiesgo}</Aviso>}
          <ul className="divide-y divide-borde">
            {c.armas.map((a) => {
              const sigue = faltaParaSubir(a.puntos);
              return (
                <li key={a.arma} className="flex items-start justify-between gap-4 py-3 text-sm first:pt-0 last:pb-0">
                  <div>
                    <p className="font-medium">{t.comun.armas[a.arma]}</p>
                    <p>
                      {td.nivel(a.nivel)}, {td.rangos[a.nivel]}
                    </p>
                    <p className="text-texto-suave">{sigue ? td.inicio.siguienteNivel(sigue.faltan, sigue.nivel) : td.inicio.nivelMaximo}</p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-lg font-semibold leading-tight">{td.puntos(a.puntos)}</p>
                    <p className="text-texto-suave">{td.inicio.balance(a.ganados, a.perdidos)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Tarjeta>
      ))}

      <Link href="/desafios/ranking#niveles" className={`${estiloBoton("secundario")} self-start`}>
        {td.inicio.verNiveles}
      </Link>

      {terminados.length > 0 && <Tarjeta titulo={td.inicio.terminados}>{lista(terminados)}</Tarjeta>}
    </div>
  );
}
