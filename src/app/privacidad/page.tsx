import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import Link from "next/link";

import { RADIO_DISPLAY_M, RADIO_OFFSET_M } from "@/lib/geo";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await traductor();
  return {
  alternates: { canonical: "/privacidad" },
  openGraph: { url: "/privacidad" },
  title: tx("Privacidad"),
  description: tx("Qué datos guarda Esgrimarket, para qué, y cómo borrarlos."),
};
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>
      <div className="mt-2 space-y-3 text-texto-suave">{children}</div>
    </section>
  );
}

export default async function PaginaPrivacidad() {
  const tx = await traductor();
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">
        {tx("Política de privacidad")}
      </h1>
      <p className="mt-1 text-sm text-texto-suave">
        {tx("Última actualización: 27 de diciembre de 2026")}
      </p>

      <p className="mt-6 text-texto-suave">
        {tx("Esgrimarket es un proyecto gratuito para la comunidad de esgrima. No vendemos datos y no hacemos publicidad dirigida. Sí usamos una herramienta de medición para entender cómo se usa el sitio; está explicado abajo.")}
      </p>

      <Seccion titulo={tx("Qué guardamos")}>
        <p>
          <strong className="text-texto">{tx("Tu mail.")}</strong> {tx("Es lo único obligatorio: sirve para entrar. No lo mostramos a nadie.")}
        </p>
        <p>
          <strong className="text-texto">{tx("Tu teléfono.")}</strong> {tx("Se usa para armar el link de WhatsApp de tus publicaciones.")}{" "}
          <strong className="text-texto">{tx("Nunca aparece en la página.")}</strong>{" "}
          {tx("Quien quiere contactarte aprieta un botón que lo lleva a WhatsApp, y recién ahí ve tu número. Está guardado de forma que ni siquiera una consulta a la base lo devuelve en lote.")}
        </p>
        <p>
          <strong className="text-texto">{tx("Tu nombre, tu sala y tus zonas de entrega")}</strong>{tx(", si los cargás. Todo opcional.")}
        </p>
        <p>
          <strong className="text-texto">{tx("Tus publicaciones")}</strong>{tx(": título, descripción, características, precio y fotos. Eso es público, es el sentido de la app.")}{" "}
          {tx("Si al publicar dejás marcada la opción, también sale en el Instagram de Esgrimarket, con el título, el precio, la zona y la primera foto. Tu nombre y tu teléfono no. Una herramienta de IA escribe la frase que lo acompaña. Borrar la publicación no borra ese posteo: escribinos y lo sacamos.")}
        </p>
        <p>
          <strong className="text-texto">{tx("Cuántas veces")}</strong> {tx("alguien apretó el botón de WhatsApp en cada publicación tuya. Es un número, no guardamos quién fue.")}
        </p>
      </Seccion>

      <Seccion titulo={tx("Si participás de los desafíos")}>
        <p>
          {tx("Es optativo y te registrás aparte. Guardamos tu")}{" "}
          <strong className="text-texto">{tx("nombre y apellido")}</strong>{tx(", tu")}{" "}
          <strong className="text-texto">{tx("fecha de nacimiento")}</strong>{tx(", tus armas, tu sala, y los desafíos, resultados y reseñas.")}
        </p>
        <p>
          {tx("En el ranking, que es público, se ven el nombre, la sala, el arma y los puntos. La fecha de nacimiento no la ve nadie: sirve para calcular la categoría. Tu teléfono lo ve solo tu rival, y recién cuando el desafío se acepta.")}
        </p>
        <p>
          <strong className="text-texto">{tx("Los menores de 18")}</strong> {tx("no se pueden registrar solos: los registra y aprueba su madre, padre o tutor desde su propia cuenta, y guardamos quién lo aprobó y cuándo. Del menor se muestra solo el nombre con la inicial del apellido, el contacto es siempre el del adulto, y ningún adulto puede buscarlo ni desafiarlo.")}
        </p>
        <p>
          {tx("Podés dar de baja a un esgrimista cuando quieras: se borran su nombre, su fecha de nacimiento y sus datos. Queda el resultado sin nombre, para que el rival no pierda sus puntos.")}
        </p>
      </Seccion>

      <Seccion titulo={tx("La ubicación es aproximada a propósito")}>
        <p>
          {tx("Si marcás dónde se retira algo, tu dispositivo")}{" "}
          <strong className="text-texto">
            {tx("corre el punto al azar hasta")} {RADIO_OFFSET_M} {tx("metros antes de enviarlo")}
          </strong>
          {tx(". La coordenada exacta no sale nunca de tu teléfono o computadora: no llega a nuestro servidor ni queda guardada en ningún lado.")}
        </p>
        <p>
          {tx("En el mapa se dibuja un círculo de")} {RADIO_DISPLAY_M} {tx("metros alrededor de ese punto ya corrido. Nadie puede deducir tu dirección, ni nosotros.")}
        </p>
      </Seccion>

      <Seccion titulo={tx("Cómo medimos el uso del sitio")}>
        <p>
          {tx("Usamos")} <strong className="text-texto">Microsoft Clarity</strong> {tx("para entender qué se mira y qué no funciona. Guarda cookies en tu navegador y registra cómo se usa la página: qué tocás, hasta dónde bajás, por dónde movés el mouse.")}
        </p>
        <p>
          {tx("No sabemos quién sos: no se le manda tu nombre, tu mail ni tu teléfono. Sirve para ver, por ejemplo, que mucha gente abandona una pantalla en el mismo punto, y arreglarla.")}
        </p>
        <p>
          {tx("Si no querés que te mida, podés usar el modo privado del navegador o activar “No rastrear”, y cualquier bloqueador de rastreo lo frena.")}
        </p>
        <p>
          {tx("En las pantallas de los desafíos le pedimos que tape todos los textos.")}
        </p>
        <p>
          {tx("Si elegís otro idioma, lo recordamos con una cookie en tu navegador. No dice nada más que el idioma.")}
        </p>
      </Seccion>

      <Seccion titulo={tx("Con quién se comparte")}>
        <p>
          {tx("Con nadie, en el sentido comercial. Pero la app corre sobre servicios de terceros que técnicamente ven ciertos datos:")}
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong className="text-texto">Supabase</strong> {tx("guarda la base de datos y las fotos, en servidores de Estados Unidos.")}
          </li>
          <li>
            <strong className="text-texto">Vercel</strong> {tx("aloja el sitio y ve las direcciones IP de las visitas, como cualquier servidor web. Con eso nos dice desde qué país te conectás, para abrir el mapa ahí. No lo guardamos.")}
          </li>
          <li>
            <strong className="text-texto">Gmail</strong> {tx("envía los mails con el código de ingreso.")}
          </li>
          <li>
            <strong className="text-texto">OpenStreetMap</strong> {tx("provee las imágenes del mapa. Cuando abrís la página del mapa, tu navegador se las pide directamente a ellos, así que ven tu IP.")}
          </li>
        </ul>
      </Seccion>

      <Seccion titulo={tx("Cuánto tiempo")}>
        <p>
          {tx("Las publicaciones quedan hasta que las marcás como vendidas o las borrás. A los 45 días te preguntamos si la seguís vendiendo.")}
        </p>
        <p>
          {tx("Tus datos de cuenta quedan mientras la cuenta exista. Si la borrás, se va todo: publicaciones, fotos, teléfono y mail.")}
        </p>
      </Seccion>

      <Seccion titulo={tx("Tus derechos")}>
        <p>
          {tx("Podés ver y cambiar todos tus datos desde")}{" "}
          <Link href="/cuenta" className="text-acento underline">
            {tx("tu cuenta")}
          </Link>
          {tx(", y borrar la cuenta entera desde esa misma pantalla, sin pedirle permiso a nadie ni escribir un mail.")}
        </p>
        <p>
          {tx("En Argentina rige la Ley 25.326 de Protección de los Datos Personales. La Agencia de Acceso a la Información Pública es el organismo de control y atiende las denuncias de quien considere que sus derechos fueron vulnerados.")}
        </p>
      </Seccion>

      <Seccion titulo={tx("Las operaciones son entre ustedes")}>
        <p>
          {tx("Esgrimarket sólo publica avisos y conecta por WhatsApp. No intermediamos pagos, no verificamos productos y no participamos de las entregas. Lo que se acuerde después del primer mensaje corre por cuenta de las dos partes.")}
        </p>
      </Seccion>

      <Seccion titulo={tx("Contacto")}>
        <p>
          {tx("Escribinos a")}{" "}
          <a href="mailto:esgrimanaval@gmail.com" className="text-acento underline">
            esgrimanaval@gmail.com
          </a>
          .
        </p>
      </Seccion>
    </div>
  );
}
