import { Tarjeta } from "@/components/desafios/ui";
import { listaSalas, misDesafios, salasBuscables } from "@/lib/desafios/datos";
import { textosActuales } from "@/lib/idioma/servidor";
import { paisDeE164 } from "@/lib/whatsapp";
import { FormRegistro } from "../campos";
import { ANCHO } from "../partes";

export default async function RegistroPage({ searchParams }: { searchParams: Promise<{ para?: string }> }) {
  const { para } = await searchParams;
  const t = await textosActuales();
  const [{ cuenta, competidores }, salas] = await Promise.all([misDesafios(), listaSalas()]);
  return (
    <div className={ANCHO}>
      <h1 className="text-4xl sm:text-5xl font-black leading-none tracking-[-0.02em]">{t.desafios.registro.titulo}</h1>
      <Tarjeta>
        <FormRegistro
          salas={salasBuscables(salas)}
          menor={para === "menor"}
          soloMenor={competidores.some((c) => !c.a_cargo)}
          adulto={cuenta?.nombre}
          telefono={cuenta?.telefono ?? ""}
          pais={paisDeE164(cuenta?.telefono_e164)}
        />
      </Tarjeta>
    </div>
  );
}
