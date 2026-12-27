import Link from "next/link";
import { FormAccion } from "@/components/desafios/form-accion";
import { Boton, Chapa, estiloBoton, fechaCorta, Tarjeta } from "@/components/desafios/ui";
import { listaSalas, salasBuscables, requerirCompetidor } from "@/lib/desafios/datos";
import { textosActuales } from "@/lib/idioma/servidor";
import { paisDeE164 } from "@/lib/whatsapp";
import { darDeBaja } from "../acciones";
import { FormPerfil } from "../campos";
import { ANCHO } from "../partes";

export default async function PerfilPage() {
  const t = await textosActuales();
  const [{ cuenta, competidores }, salas] = await Promise.all([requerirCompetidor(), listaSalas()]);
  const td = t.desafios;
  return (
    <div className={ANCHO}>
      <h1 className="text-4xl sm:text-5xl font-black leading-none tracking-[-0.02em]">{td.perfil.titulo}</h1>
      <p className="mt-2 text-lg leading-snug">{td.perfil.datos}</p>
      {competidores.map((c) => {
        return (
          <Tarjeta key={c.id} titulo={`${c.nombre} ${c.apellido}`} acciones={<Chapa tono="azul">{td.categorias[c.categoria]}</Chapa>}>
            <p className="text-sm text-texto-suave">
              {td.registro.nacimiento}: {fechaCorta(c.fecha_nacimiento)}
              {c.a_cargo && c.aprobado_en && <span className="block">{td.perfil.aprobado(fechaCorta(c.aprobado_en))}</span>}
            </p>
            {!c.suspendido && (
              <FormPerfil
                id={c.id}
                armas={c.armas.map((a) => a.arma)}
                salaId={c.sala_id}
                salas={salasBuscables(salas)}
                telefono={cuenta?.telefono ?? ""}
                pais={paisDeE164(cuenta?.telefono_e164)}
                menor={c.a_cargo}
              />
            )}
            <FormAccion accion={darDeBaja.bind(null, c.id)} confirmar={td.perfil.confirmarBaja(c.nombre)} className="flex flex-col gap-2 border-t border-borde pt-4">
              <p className="text-sm text-texto-suave">{td.perfil.bajaAyuda}</p>
              <Boton variante="peligro" className="self-start">
                {td.perfil.baja}
              </Boton>
            </FormAccion>
          </Tarjeta>
        );
      })}
      <Link href="/desafios/registro?para=menor" className={`${estiloBoton("secundario")} self-start`}>
        {td.inicio.registrarOtro}
      </Link>
    </div>
  );
}
