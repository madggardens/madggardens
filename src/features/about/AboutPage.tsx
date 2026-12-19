import { Link } from 'react-router-dom';

const steps = [
  {
    number: '01',
    title: 'Explora',
    description:
      'Consulta el mapa para descubrir jardines activos, conocer su estado y ver qué iniciativas existen cerca de ti.',
  },
  {
    number: '02',
    title: 'Comparte un rincón',
    description:
      'Si conoces un pequeño espacio descuidado con potencial, crea una propuesta con su ubicación, fotografías y una breve descripción.',
  },
  {
    number: '03',
    title: 'Revisamos la propuesta',
    description:
      'Antes de aparecer públicamente, la propuesta se revisa para comprobar que la información sea útil, segura y respetuosa con el entorno.',
  },
  {
    number: '04',
    title: 'Cultivamos comunidad',
    description:
      'El jardín se convierte en un punto de encuentro: vecinos que se conocen, comparten cuidados y hacen seguimiento de su evolución.',
  },
];

export function AboutPage() {
  return (
    <main className="min-h-screen text-[#193c2b]">
      <header className="border-b border-[#cbdcc4]/80 bg-[#f8faf2]/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
          <Link className="group flex items-center gap-3" to="/">
            <img
              alt=""
              aria-hidden="true"
              className="h-11 w-11 rounded-xl object-cover shadow-sm transition group-hover:rotate-3"
              src="/guerrilla-gardens-logo-simple.png"
            />
            <span>
              <span className="garden-display block whitespace-nowrap text-xl font-semibold leading-none text-[#183e2a] sm:text-2xl">
                Guerrilla <span className="text-[#5d8e53]">Gardens</span>
              </span>
              <span className="mt-1 block whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.11em] text-[#728373] sm:text-xs sm:tracking-[0.16em]">
                Jardines urbanos de Madrid
              </span>
            </span>
          </Link>
          <Link
            className="whitespace-nowrap rounded-full border border-[#b9ceb1] bg-white/80 px-3 py-2.5 text-xs font-bold text-[#28563b] shadow-sm transition hover:bg-white sm:px-4 sm:text-sm"
            to="/"
          >
            Volver al mapa
          </Link>
        </div>
      </header>

      <article className="relative mx-auto max-w-7xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
        <header className="max-w-4xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#5e8957]">
            ¿Esto qué es?
          </p>
          <h1 className="garden-display mt-4 text-4xl font-semibold leading-tight text-[#183e2a] sm:text-6xl">
            Jardinería de guerrilla en Madrid para una ciudad más habitable
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-[#4f6858] sm:text-xl">
            Guerrilla Gardens es una herramienta vecinal para localizar, compartir y cuidar esos
            pequeños espacios olvidados de la ciudad que pueden volver a llenarse de vida.
          </p>
        </header>

        <section className="garden-card mt-12 grid gap-8 rounded-[2rem] p-7 sm:p-10 lg:grid-cols-[1.4fr_0.8fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#5e8957]">
              Una herramienta para el barrio
            </p>
            <h2 className="garden-display mt-3 text-3xl font-semibold text-[#214b33]">
              Recuperar un rincón también es recuperar relaciones
            </h2>
            <div className="mt-5 space-y-4 leading-7 text-[#526b59]">
              <p>
                En muchas calles quedan alcorques vacíos, parterres descuidados y pequeños solares
                sin uso. A veces solo necesitan atención, plantas adecuadas y un grupo de personas
                dispuestas a cuidarlos. Esta app ayuda a hacer visibles esos lugares y a conectar a
                quienes quieren mejorarlos.
              </p>
              <p>
                Plantar juntos mejora el paisaje, aporta sombra y biodiversidad y hace más agradable
                caminar por el barrio. Pero su valor va más allá de lo verde: compartir
                herramientas, turnos de riego y aprendizajes crea confianza, comunidad y nuevas
                amistades entre personas que quizá llevaban años viviendo cerca sin conocerse.
              </p>
            </div>
          </div>
          <aside className="relative overflow-hidden rounded-[1.5rem] bg-[#e7f0df] p-6 text-[#315642]">
            <img
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.4] mix-blend-multiply"
              src="/agave-illustration.jpg"
            />
            <p className="garden-display relative z-10 text-2xl font-semibold leading-snug">
              No se trata solo de plantar. Se trata de cuidar en común el lugar que compartimos.
            </p>
          </aside>
        </section>

        <section
          className="mt-16 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]"
          aria-labelledby="guerrilla-title"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#5e8957]">
              El movimiento
            </p>
            <h2
              className="garden-display mt-3 text-3xl font-semibold text-[#214b33]"
              id="guerrilla-title"
            >
              ¿Qué es el Guerrilla Gardening?
            </h2>
            <figure className="mt-8 hidden max-w-xs lg:block">
              <img
                alt="Ilustración de Guerrilla Gardens basada en una fotografía de Vanessa Harden"
                className="aspect-square w-full rounded-[2rem] bg-white/70 object-cover shadow-sm ring-1 ring-[#d5e2cf]"
                src="/guerrilla-gardens-logo-simple.png"
              />
              <figcaption className="mt-3 text-xs text-[#708176]">
                Imagen original de{' '}
                <a
                  className="font-semibold text-[#3e7b52] underline decoration-[#9fbe97] underline-offset-2 transition hover:text-[#28563b]"
                  href="https://www.flickr.com/photos/vanessaharden/3504005607"
                  rel="noreferrer"
                  target="_blank"
                >
                  Vanessa Harden ↗
                </a>
              </figcaption>
            </figure>
          </div>
          <div className="relative overflow-hidden rounded-[1.5rem] lg:overflow-visible lg:rounded-none">
            <img
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-[0.2] lg:hidden"
              src="/guerrilla-gardens-logo-simple.png"
            />
            <div className="relative z-10 space-y-4 text-base leading-7 text-[#526b59]">
              <p>
                El <em>Guerrilla Gardening</em>, o jardinería de guerrilla, es un movimiento
                ciudadano que transforma espacios urbanos abandonados o degradados mediante la
                plantación y el cuidado comunitario. Nació como una forma directa y creativa de
                reclamar ciudades más verdes, humanas y participativas.
              </p>
              <p>
                Su espíritu combina ecología urbana y acción vecinal: observar el entorno, detectar
                un lugar que necesita atención y organizarse para mejorarlo. Hoy muchas iniciativas
                se coordinan con asociaciones, comunidades y administraciones para que las
                actuaciones sean duraderas y beneficiosas para todo el barrio.
              </p>
              <p>
                Cada intervención debe respetar la normativa local, la propiedad, la accesibilidad y
                la seguridad. También conviene escoger especies apropiadas —preferiblemente
                autóctonas y no invasoras—, prever el riego y no ocupar zonas de paso ni espacios
                con instalaciones o suelos potencialmente peligrosos.
              </p>
              <p className="pt-1 text-xs text-[#708176] lg:hidden">
                Imagen original de{' '}
                <a
                  className="font-semibold text-[#3e7b52] underline decoration-[#9fbe97] underline-offset-2"
                  href="https://www.flickr.com/photos/vanessaharden/3504005607"
                  rel="noreferrer"
                  target="_blank"
                >
                  Vanessa Harden ↗
                </a>
              </p>
              <br />
            </div>
          </div>
        </section>

        <section className="mt-16" aria-labelledby="how-title">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#5e8957]">Paso a paso</p>
          <h2 className="garden-display mt-3 text-3xl font-semibold text-[#214b33]" id="how-title">
            ¿Cómo funciona la app?
          </h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2">
            {steps.map((step) => (
              <li className="garden-card rounded-[1.5rem] p-6" key={step.number}>
                <span className="text-xs font-bold tracking-[0.18em] text-[#6d9568]">
                  {step.number}
                </span>
                <h3 className="mt-2 text-lg font-bold text-[#28563b]">{step.title}</h3>
                <p className="mt-2 leading-7 text-[#607466]">{step.description}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-16 rounded-[2rem] bg-[#2f6745] px-7 py-9 text-white sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-10">
          <div>
            <h2 className="garden-display text-3xl font-semibold">
              ¿Hay un rincón esperando cerca de ti?
            </h2>
            <p className="mt-3 max-w-2xl leading-7 text-[#dcebd9]">
              Empieza explorando los jardines activos. Si conoces un espacio con potencial, comparte
              la idea y ayuda a que más vecinos puedan sumarse.
            </p>
          </div>
          <Link
            className="mt-6 inline-flex shrink-0 rounded-full bg-[#eef5e9] px-6 py-3 font-bold text-[#28563b] transition hover:bg-white sm:mt-0"
            to="/"
          >
            Ver jardines activos
          </Link>
        </section>
      </article>
    </main>
  );
}
