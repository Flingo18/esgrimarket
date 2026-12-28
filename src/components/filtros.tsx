import { traductor } from "@/lib/idioma/servidor";
import Link from "next/link";

import { ARMAS, CATEGORIAS } from "@/lib/taxonomy";
import { ZONAS_AMBA, ZONAS_PAISES, ZONAS_PROVINCIAS } from "@/lib/geo";

// 16 px y no menos: con letra más chica el iPhone hace zoom solo al tocar.
const CAMPO =
  "min-h-11 w-full rounded-xl bg-white text-tinta text-base px-3.5 placeholder:text-tinta-suave";

type Valores = Record<string, string | undefined>;

/** El inicio con estos filtros, cambiando sólo uno. */
function enlace(valores: Valores, cambio: Valores): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...valores, ...cambio })) {
    if (v) params.set(k, v);
  }
  const q = params.toString();
  return q ? `/?${q}` : "/";
}

function Opciones({
  titulo,
  clave,
  opciones,
  valores,
}: {
  titulo: string;
  clave: string;
  opciones: [string, string][];
  valores: Valores;
}) {
  return (
    <div role="group" aria-labelledby={`pregunta-${clave}`}>
      <p id={`pregunta-${clave}`} className="mb-1.5 font-bold">
        {titulo}
      </p>
      <div className="flex flex-wrap gap-2 lg:gap-1.5">
      {opciones.map(([id, label]) => {
        const elegida = (valores[clave] ?? "") === id;
        return (
          <Link
            key={id}
            href={enlace(valores, { [clave]: id })}
            scroll={false}
            aria-current={elegida ? "true" : undefined}
            className={`min-h-11 flex items-center rounded-full px-3.5 lg:px-3 font-bold ${
              elegida
                ? "bg-coral text-tinta"
                : "bg-album-hondo text-white hover:bg-white hover:text-tinta"
            }`}
          >
            {label}
          </Link>
        );
      })}
      </div>
    </div>
  );
}

/**
 * Las dos preguntas que cualquiera puede contestar —qué tirás y con qué
 * mano— van como enlaces: un toque y listo. El resto es un formulario GET.
 * Todo queda en la URL, así se puede compartir "todos los sables zurdos" por
 * WhatsApp y funciona sin JavaScript.
 */
export async function Filtros({ valores }: { valores: Valores }) {
  const tx = await traductor();
  const hayMas = Boolean(valores.categoria || valores.zona || valores.orden);

  return (
    <div className="space-y-2.5">
      <Opciones
        titulo={tx("¿Qué arma tirás?")}
        clave="arma"
        valores={valores}
        opciones={[["", tx("Todas")], ...Object.entries(ARMAS).map(([id, a]): [string, string] => [id, tx(a)])]}
      />
      <Opciones
        titulo={tx("¿Con qué mano?")}
        clave="mano"
        valores={valores}
        opciones={[["", tx("Da igual")], ["diestro", tx("Diestro")], ["zurdo", tx("Zurdo")]]}
      />

      {/* `key`: los campos no están controlados, y al entrar por otro enlace
          se quedaban con lo que tenían escrito antes. */}
      <form key={JSON.stringify(valores)} className="space-y-2.5 pt-1.5">
        {valores.arma && <input type="hidden" name="arma" value={valores.arma} />}
        {valores.mano && <input type="hidden" name="mano" value={valores.mano} />}

        <div className="flex gap-2">
          <input
            type="search"
            name="q"
            defaultValue={valores.q ?? ""}
            aria-label={tx("Buscar equipamiento")}
            placeholder={tx("Careta, guante, cable…")}
            className={`${CAMPO} flex-1 min-w-0`}
          />
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-white text-tinta font-extrabold px-4 hover:bg-coral"
          >
            {tx("Buscar")}
          </button>
        </div>

        <details open={hayMas} className="group">
          <summary className="min-h-11 inline-flex items-center font-bold cursor-pointer underline decoration-2 underline-offset-4 [&::-webkit-details-marker]:hidden list-none">
            <span className="group-open:hidden">{tx("Más filtros")}</span>
            <span className="hidden group-open:inline">{tx("Menos filtros")}</span>
          </summary>

          <div className="grid gap-2 pt-1">
            <select
              name="categoria"
              aria-label={tx("Categoría")}
              defaultValue={valores.categoria ?? ""}
              className={CAMPO}
            >
              <option value="">{tx("Todas las categorías")}</option>
              {Object.entries(CATEGORIAS).map(([id, label]) => (
                <option key={id} value={id}>{tx(label)}</option>
              ))}
            </select>

            <select
              name="zona"
              aria-label={tx("Zona")}
              defaultValue={valores.zona ?? ""}
              className={CAMPO}
            >
              <option value="">{tx("Cualquier zona")}</option>
              {/* Agrupado: sin esto son 27 opciones seguidas y encontrar la
                  propia provincia se vuelve una lectura larga. */}
              <optgroup label={tx("Buenos Aires")}>
                {ZONAS_AMBA.map(([id, z]) => (
                  <option key={id} value={id}>{tx(z.label)}</option>
                ))}
              </optgroup>
              <optgroup label={tx("Resto del país")}>
                {ZONAS_PROVINCIAS.map(([id, z]) => (
                  <option key={id} value={id}>{tx(z.label)}</option>
                ))}
              </optgroup>
              <optgroup label={tx("Otros países")}>
                {Object.entries(ZONAS_PAISES).map(([id, z]) => (
                  <option key={id} value={id}>{tx(z.label)}</option>
                ))}
              </optgroup>
            </select>

            <select
              name="orden"
              aria-label={tx("Ordenar por")}
              defaultValue={valores.orden ?? ""}
              className={CAMPO}
            >
              <option value="">{tx("Primero lo básico")}</option>
              <option value="reciente">{tx("Más recientes")}</option>
              <option value="barato">{tx("Más baratos")}</option>
              <option value="caro">{tx("Más caros")}</option>
            </select>

            <button
              type="submit"
              className="min-h-11 rounded-xl bg-white text-tinta font-extrabold hover:bg-coral"
            >
              {tx("Aplicar filtros")}
            </button>
          </div>
        </details>
      </form>
    </div>
  );
}
