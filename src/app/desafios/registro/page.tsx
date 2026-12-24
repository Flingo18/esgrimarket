import { Tarjeta } from "@/components/desafios/ui";
import { listaSalas, misDesafios, salasBuscables } from "@/lib/desafios/datos";
import { TEXTOS } from "@/lib/desafios/textos";
import { paisDeE164 } from "@/lib/whatsapp";
import { FormRegistro } from "../campos";
import { ANCHO } from "../partes";

export default async function RegistroPage({ searchParams }: { searchParams: Promise<{ para?: string }> }) {
  const { para } = await searchParams;
  const t = TEXTOS;
  const [{ cuenta, competidores }, salas] = await Promise.all([misDesafios(), listaSalas()]);
  return (
    <div className={ANCHO}>
      <h1 className="text-2xl font-semibold tracking-tight">{t.desafios.registro.titulo}</h1>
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
