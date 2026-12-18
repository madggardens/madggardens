# Guerrilla Gardens Madrid

Mapa comunitario para localizar, proponer y cuidar pequeños jardines urbanos de Madrid.

La aplicación incluye un mapa público, acceso por enlace mágico u OAuth, propuestas moderadas,
fichas con fotografías y plantas, comentarios y un panel de administración. El repositorio reúne la
SPA React, la API Nitro y el esquema de Supabase/PostGIS.

## Puesta en marcha

### Requisitos

- Node.js 24 y npm 11
- Docker Desktop o Docker Engine
- Supabase CLI (se instala con las dependencias del proyecto)

### Instalación local

```bash
npm ci
npm run supabase:start
npm run db:setup
```

Copia `.env.example` como `.env.local` y completa las claves que muestra:

```bash
npx supabase status
```

Usa `API_URL` tanto para `VITE_SUPABASE_URL` como para `SUPABASE_URL`, `PUBLISHABLE_KEY` para
`VITE_SUPABASE_PUBLISHABLE_KEY` y `SECRET_KEY` solo para `SUPABASE_SECRET_KEY`. Genera valores
aleatorios diferentes de al menos 32 caracteres para `CURSOR_SIGNING_SECRET`, `CRON_SECRET` y
`MONITORING_SECRET`.

> Nunca pongas una clave secreta en una variable que empiece por `VITE_` ni subas `.env.local` al
> repositorio.

Inicia la aplicación:

```bash
npm run dev
```

Abre <http://localhost:3000>. Supabase Studio estará disponible en
<http://localhost:54323> y los correos locales en Mailpit, <http://localhost:54324>.

`db:setup` reconstruye la base local y elimina sus datos. No es necesario ejecutarlo en cada
arranque. Para detener Supabase usa `npm run supabase:stop`.

## Comprobaciones

```bash
npm run typecheck
npm run lint
npm run format:check
npm run check:openapi
npm run test:run
npm run build
```

Las pruebas de base de datos necesitan Supabase local en ejecución:

```bash
npm run db:test
```

El recorrido E2E reconstruye la base local, ejecuta Chromium y detiene Supabase al terminar:

```bash
npx playwright install chromium
npm run test:e2e
```

## Estructura

| Ruta        | Contenido                                       |
| ----------- | ----------------------------------------------- |
| `src/`      | Interfaz React y cliente de la API              |
| `server/`   | Endpoints y lógica de servidor Nitro            |
| `shared/`   | Contratos y validaciones compartidas            |
| `supabase/` | Migraciones, seed y pruebas SQL                 |
| `data/`     | Perímetro municipal versionado y su procedencia |
| `docs/`     | Arquitectura, despliegue y operación            |

## Documentación

- [Desplegar y operar la aplicación](docs/deployment.md)
- [Adaptar el proyecto a otra ciudad](README_FOR_YOUR_CITY.md)
- [Especificación técnica](docs/ai_full_documentation.md)
- [Migración a un servidor propio](docs/local-production-migration.md)

La API publica su especificación en [`docs/openapi.json`](docs/openapi.json). Los usuarios
registrados pueden enviar ideas sobre la aplicación desde `/sugerencias`; los administradores las
reciben en una sección específica de su panel.

La producción oficial se sirve desde infraestructura propia. GitHub Actions valida los cambios, pero
los pushes no despliegan automáticamente la aplicación; consulta la guía de despliegue para preparar
y activar una release de forma explícita.

## Licencia

Este proyecto se distribuye bajo la [GNU General Public License v3.0](LICENSE).
