import Link from "next/link";
import { Chapa, type Tono } from "@/components/desafios/ui";
import type { Textos } from "@/lib/desafios/textos";
import { conSigno, type Desafio, type Estado, type MarcaArma } from "@/lib/desafios/tipos";

export const ANCHO = "mx-auto flex max-w-4xl flex-col gap-6 px-4 pt-6 sm:pt-8";

const TONO: Record<Estado, Tono> = {
  pendiente: "azul",
  aceptado: "azul",
  informado: "azul",
  disputa: "rojo",
  confirmado: "verde",
  rechazado: "gris",
  vencido: "gris",
  cancelado: "gris",
  anulado: "gris",
};

export const ChapaEstado = ({ estado, t }: { estado: Estado; t: Textos }) => <Chapa tono={TONO[estado]}>{t.desafios.estado[estado]}</Chapa>;

export const fechaLarga = (iso: string) =>
  new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" });

/** Tanteo con lo mío primero: "15-8". */
export const miTanteo = (d: Desafio) =>
  d.toques_retador === null ? null : d.lado === "retador" ? `${d.toques_retador}-${d.toques_desafiado}` : `${d.toques_desafiado}-${d.toques_retador}`;

export function FilaDesafio({ d, quien, t }: { d: Desafio; quien?: string; t: Textos }) {
  const tanteo = miTanteo(d);
  return (
    <li>
      <Link href={`/desafios/${d.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:bg-fondo-sutil">
        <span className="min-w-0">
          <span className="block font-medium">
            {quien && `${quien} `}
            {quien ? t.desafios.inicio.contra(d.rival ?? t.desafios.baja) : (d.rival ?? t.desafios.baja)}
          </span>
          <span className="block text-texto-suave">
            {t.comun.armas[d.arma]}
            {d.rival_sala && ` · ${d.rival_sala}`}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-3 tabular-nums">
          {tanteo && <span className="font-medium">{tanteo}</span>}
          {d.estado === "confirmado" && d.puntos !== null && <span className="text-texto-suave">{conSigno(d.puntos)}</span>}
          <ChapaEstado estado={d.estado} t={t} />
        </span>
      </Link>
    </li>
  );
}

/** Nivel, rango y puntos en cada arma. */
export function TablaArmas({ armas, t }: { armas: MarcaArma[]; t: Textos }) {
  return (
    <ul className="divide-y divide-borde text-sm">
      {armas.map((a) => (
        <li key={a.arma} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2">
          <span>
            <span className="font-medium">{t.comun.armas[a.arma]}</span>{" "}
            <span className="text-texto-suave">
              {t.desafios.nivel(a.nivel)}, {t.desafios.rangos[a.nivel]}
            </span>
          </span>
          <span className="tabular-nums">
            {t.desafios.puntos(a.puntos)} <span className="text-texto-suave">({t.desafios.inicio.balance(a.ganados, a.perdidos)})</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
