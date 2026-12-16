import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import './LegalPage.css';

type LegalPageKind = 'legal' | 'privacy' | 'cookies';

const sections: Record<
  LegalPageKind,
  { eyebrow: string; title: string; intro: string; content: ReactNode }
> = {
  legal: {
    eyebrow: 'Información del proyecto',
    title: 'Aviso legal',
    intro:
      'Información básica sobre Guerrilla Gardens, su finalidad y las condiciones de uso del servicio.',
    content: (
      <>
        <section>
          <h2>Responsable y contacto</h2>
          <p>
            Guerrilla Gardens es un proyecto abierto creado por Mario Guinda. El código y el canal
            de contacto del proyecto están disponibles en el{' '}
            <a href="https://github.com/madggardens/madggardens" rel="noreferrer" target="_blank">
              repositorio oficial de GitHub
            </a>
            . No publiques datos personales o sensibles en una incidencia pública.
          </p>
        </section>
        <section>
          <h2>Finalidad</h2>
          <p>
            La aplicación permite localizar jardines urbanos, proponer nuevos espacios y colaborar
            en la actualización de su información. Es una iniciativa comunitaria y no sustituye
            autorizaciones municipales, comprobaciones de propiedad ni asesoramiento técnico.
          </p>
        </section>
        <section>
          <h2>Uso responsable</h2>
          <p>
            Las aportaciones deben ser veraces, respetuosas y limitarse a información útil sobre los
            jardines. No deben incluir datos personales de terceros, contenido ilícito ni
            ubicaciones cuya publicación pueda generar un riesgo. Las propuestas pueden moderarse o
            retirarse para proteger la comunidad y el servicio.
          </p>
        </section>
        <section>
          <h2>Propiedad intelectual y datos cartográficos</h2>
          <p>
            El código del proyecto se publica con las condiciones indicadas en su repositorio. Los
            mapas, fotografías, fichas de plantas y otros recursos de terceros conservan sus propias
            licencias y atribuciones, indicadas en la interfaz o en su fuente original.
          </p>
        </section>
      </>
    ),
  },
  privacy: {
    eyebrow: 'Protección de datos',
    title: 'Política de privacidad',
    intro:
      'Qué información se trata al utilizar Guerrilla Gardens, para qué se utiliza y qué opciones tienes.',
    content: (
      <>
        <section>
          <h2>Datos que se tratan</h2>
          <p>
            Al crear una cuenta se trata tu dirección de correo, el identificador de usuario y los
            datos técnicos necesarios para autenticarte. Si participas, también se guardan las
            propuestas, sugerencias, fotografías y demás contenido que envíes. Los registros de
            seguridad pueden incluir dirección IP, fecha, ruta solicitada e identificadores técnicos
            seudonimizados.
          </p>
        </section>
        <section>
          <h2>Finalidades y bases jurídicas</h2>
          <ul>
            <li>
              Prestar el servicio solicitado, gestionar la cuenta y publicar las aportaciones
              aprobadas.
            </li>
            <li>
              Moderar contenido, evitar abuso y mantener la seguridad, sobre la base del interés
              legítimo del proyecto y de su comunidad.
            </li>
            <li>
              Usar tu ubicación únicamente cuando das permiso al navegador; puedes seguir usando el
              mapa sin concederlo.
            </li>
            <li>
              Medir visitas y páginas consultadas mediante Google Analytics 4 únicamente cuando
              prestas tu consentimiento. Puedes rechazarlo o retirarlo sin perder funciones.
            </li>
          </ul>
        </section>
        <section>
          <h2>Proveedores y transferencias</h2>
          <p>
            La infraestructura utiliza Supabase para autenticación, base de datos y archivos;
            Upstash puede utilizarse para limitar abusos; OpenStreetMap, HOT o MapTiler sirven el
            mapa; Open-Meteo facilita previsiones; e iNaturalist aporta información e imágenes de
            plantas. Si aceptas la analítica, Google Ireland Limited presta Google Analytics y puede
            tratar identificadores en línea, información del dispositivo y datos de navegación. Al
            cargar recursos externos, esos proveedores pueden recibir la dirección IP y datos
            técnicos de la conexión conforme a sus propias políticas y mecanismos de transferencia
            internacional.
          </p>
        </section>
        <section>
          <h2>Consentimiento para analítica</h2>
          <p>
            Google Analytics permanece bloqueado hasta que eliges “Aceptar analítica”. La base
            jurídica es tu consentimiento, que puedes retirar en cualquier momento desde
            “Preferencias de privacidad” en el pie de página. La retirada no afecta a la licitud del
            tratamiento anterior. Puedes consultar también la{' '}
            <a href="https://policies.google.com/privacy" rel="noreferrer" target="_blank">
              política de privacidad de Google
            </a>
            .
          </p>
        </section>
        <section>
          <h2>Conservación y derechos</h2>
          <p>
            La información se conserva mientras la cuenta esté activa o sea necesaria para el
            funcionamiento, la moderación y las obligaciones aplicables. Puedes solicitar acceso,
            rectificación, supresión, limitación u oposición a través del canal de contacto del
            repositorio. No incluyas información sensible en incidencias públicas; solicita allí un
            canal privado. También puedes reclamar ante la Agencia Española de Protección de Datos.
          </p>
        </section>
      </>
    ),
  },
  cookies: {
    eyebrow: 'Transparencia',
    title: 'Cookies y almacenamiento local',
    intro:
      'La app utiliza almacenamiento técnico imprescindible. Google Analytics es opcional y permanece bloqueado hasta que lo aceptas.',
    content: (
      <>
        <section>
          <h2>Qué utiliza la aplicación</h2>
          <div className="legal-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tecnología</th>
                  <th>Finalidad</th>
                  <th>Tipo</th>
                  <th>Duración</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Supabase Auth (localStorage)</td>
                  <td>Mantener la sesión iniciada y renovar de forma segura su acceso.</td>
                  <td>Necesaria</td>
                  <td>Hasta cerrar sesión o borrar los datos del navegador.</td>
                </tr>
                <tr>
                  <td>madggardens-privacy-preferences (localStorage)</td>
                  <td>Guardar tu elección sobre analítica y evitar preguntarla en cada visita.</td>
                  <td>Necesaria / preferencia</td>
                  <td>Hasta 24 meses o hasta borrar los datos del navegador.</td>
                </tr>
                <tr>
                  <td>_ga y _ga_&lt;identificador&gt;</td>
                  <td>Distinguir visitas y sesiones para elaborar estadísticas agregadas.</td>
                  <td>Analítica opcional (Google Analytics 4)</td>
                  <td>Hasta 2 años, salvo eliminación o retirada del consentimiento.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            No se carga el script de Google Analytics ni se envían datos a Google antes de que
            aceptes la analítica. Rechazarla no limita el mapa, la cuenta ni las funciones de
            colaboración. No se utilizan cookies publicitarias.
          </p>
        </section>
        <section>
          <h2>Servicios de terceros</h2>
          <p>
            Las teselas del mapa y algunas imágenes se descargan desde proveedores externos. La
            conexión revela necesariamente datos técnicos como la dirección IP y el recurso
            solicitado. Guerrilla Gardens no usa esas peticiones para elaborar perfiles, aunque cada
            proveedor aplica su propia política.
          </p>
        </section>
        <section>
          <h2>Cómo borrar los datos</h2>
          <p>
            El enlace “Preferencias de privacidad” del pie de página permite retirar el
            consentimiento en cualquier momento; al rechazar la analítica, la aplicación desactiva
            la medición e intenta eliminar sus cookies propias. También puedes borrar los datos del
            sitio desde los ajustes del navegador. Si eliminas el almacenamiento de autenticación,
            tendrás que iniciar sesión de nuevo.
          </p>
        </section>
      </>
    ),
  },
};

export function LegalPage({ kind }: { kind: LegalPageKind }) {
  const page = sections[kind];
  return (
    <main className="min-h-screen text-[#193c2b]">
      <header className="border-b border-[#cbdcc4]/80 bg-[#f8faf2]/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-20 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link className="garden-display text-xl font-semibold text-[#183e2a]" to="/">
            Guerrilla <span className="text-[#5d8e53]">Gardens</span>
          </Link>
          <Link
            className="rounded-full border border-[#b9ceb1] bg-white/80 px-4 py-2.5 text-sm font-bold text-[#28563b]"
            to="/"
          >
            Volver al mapa
          </Link>
        </div>
      </header>
      <article className="legal-page mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#5e8957]">
          {page.eyebrow}
        </p>
        <h1 className="garden-display mt-3 text-4xl font-semibold text-[#183e2a] sm:text-5xl">
          {page.title}
        </h1>
        <p className="mt-5 text-lg leading-8 text-[#4f6858]">{page.intro}</p>
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#7a897b]">
          Última actualización: 16 de diciembre de 2026
        </p>
        <div className="garden-card mt-10 space-y-9 rounded-[2rem] p-6 sm:p-10">{page.content}</div>
      </article>
    </main>
  );
}
