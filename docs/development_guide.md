# Guía de desarrollo

La arquitectura vigente es:

- React, Vite y TypeScript para la interfaz.
- Nitro sobre Node.js 24 para la API.
- Supabase para PostgreSQL/PostGIS, Auth y Storage.
- Upstash Redis para límites distribuidos.
- GitHub Actions únicamente para integración continua.
- Servidor propio con `systemd` y Cloudflare Tunnel para producción.

## Desarrollo local

Sigue la [puesta en marcha del README](../README.md#puesta-en-marcha). El flujo habitual es:

```bash
npm ci
npm run supabase:start
npm run db:setup
npm run dev
```

Antes de publicar cambios ejecuta las comprobaciones del README. Las pull requests y los pushes a
`main` también ejecutan `verify`, `database` y `e2e` en GitHub Actions.

## Producción

La rama `main` no activa por sí sola ningún despliegue. Una release aprobada se compila y activa
expresamente en el servidor propio. Consulta la [guía de despliegue](deployment.md) para el proceso,
las comprobaciones y el rollback.
