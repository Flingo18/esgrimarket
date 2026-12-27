import { esPaisSala } from "./paises";
import type { Lugar } from "./ubicacion";
import { paisDeE164 } from "./whatsapp";

/** El lugar del perfil, listo para un formulario. Sin país elegido, el del teléfono. */
export function lugarDelPerfil(
  p: { pais: string | null; telefono_e164: string | null; zonas_entrega: string[]; barrio: string | null } | null,
): Lugar {
  const zonas = p?.zonas_entrega ?? [];
  const telefono = paisDeE164(p?.telefono_e164);
  // Los perfiles de antes de que hubiera países tienen zonas de Argentina.
  const pais = p?.pais ?? (zonas.length === 0 && esPaisSala(telefono) ? telefono : "AR");
  return { pais, zonas, barrio: p?.barrio ?? null };
}
