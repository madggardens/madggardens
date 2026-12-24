# Despliegue y operación

La producción oficial se sirve desde un servidor propio mediante Node.js, `systemd` y un túnel de
Cloudflare:

```text
https://madggardens.ginkgosoft.es
  -> cloudflared-madggardens.service
  -> http://127.0.0.1:3001
  -> madggardens.service
  -> /srv/madggardens/current/.output/server/index.mjs
```

GitHub Actions ejecuta las comprobaciones, pero no despliega. El repositorio no debe conectarse a
ninguna plataforma de despliegue automático. Cada publicación en producción requiere crear y
activar expresamente una release en el servidor.

## 1. Requisitos del servidor

- Node.js 24 para Linux x64.
- Usuario de sistema `madggardens` sin acceso interactivo.
- Variables en `/etc/madggardens/madggardens.env`, con acceso restringido.
- Releases en `/srv/madggardens/releases/<commit>`.
- Enlace `/srv/madggardens/current` a la release activa.
- `madggardens.service` escuchando solo en `127.0.0.1:3001`.
- `cloudflared-madggardens.service` publicando el dominio oficial.
- `madggardens-cleanup.timer` ejecutando la limpieza diaria.

La instalación detallada de las unidades y del túnel está documentada en
[`local-production-migration.md`](local-production-migration.md).

## 2. Variables de entorno

Completa las variables descritas en `.env.example`. Las variables `VITE_*` se incluyen en el bundle
y nunca deben contener secretos. El resto permanece exclusivamente en el servidor.

- `APP_BASE_URL`: `https://madggardens.ginkgosoft.es` en producción.
- `ALLOWED_ORIGINS`: lista exacta de orígenes permitidos.
- `SUPABASE_URL` y `SUPABASE_SECRET_KEY`: acceso de servidor a Supabase.
- `CURSOR_SIGNING_SECRET`, `CRON_SECRET` y `MONITORING_SECRET`: secretos independientes.
- `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`: limitación distribuida de peticiones.
- `RESEND_API_KEY` y `NOTIFICATION_EMAIL_FROM`: envío de avisos de nuevos jardines a los
  administradores. El remitente debe pertenecer a un dominio verificado en Resend.

Valida el archivo sin mostrar secretos:

```bash
npm run check:deploy-env -- --env-file=/etc/madggardens/madggardens.env
```

## 3. Base de datos

Revisa siempre el proyecto remoto antes de aplicar una migración:

```bash
npx supabase link --project-ref REFERENCIA_DEL_PROYECTO
npx supabase migration list
npx supabase db push --dry-run
npx supabase db push
```

No ejecutes `db:setup` contra staging o producción: reconstruye la base y elimina datos. Las
migraciones de producción deben ser retrocompatibles y preceder a la activación del código que las
utiliza.

En la primera release con direcciones de tres palabras, comprueba que `20261223030000_garden_slugs`
figure como aplicada antes de activar la release. El paso `supabase db push` asigna una dirección
única a todos los jardines existentes y Supabase registra la migración para ejecutarla una sola vez.
Los UUID internos se conservan y los enlaces antiguos redirigen a la nueva dirección. Los jardines
nuevos reciben su dirección al crearse.

## 4. Preparar una release

Despliega únicamente un commit publicado que tenga los jobs `verify`, `database` y `e2e` en verde.
En el servidor:

```bash
commit=COMMIT_COMPLETO
release=/srv/madggardens/releases/$commit
export PATH=/opt/node-v24/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin

runuser -u madggardens -- git clone --no-checkout https://github.com/madggardens/madggardens.git "$release"
runuser -u madggardens -- git -C "$release" checkout --detach "$commit"
cd "$release"
runuser -u madggardens -- npm ci
set -a
. /etc/madggardens/madggardens.env
set +a
HOME=/srv/madggardens runuser -u madggardens --preserve-environment -- npm run check:deploy-env
HOME=/srv/madggardens runuser -u madggardens --preserve-environment -- npm run build
```

El build debe realizarse en Linux para que las dependencias nativas de Sharp coincidan con el
servidor. Comprueba que exista `.output/server/index.mjs` antes de activar la release.

## 5. Activar y validar

Guarda primero el destino anterior para poder volver atrás:

```bash
previous_release=$(readlink -f /srv/madggardens/current)
new_release=/srv/madggardens/releases/COMMIT_COMPLETO

ln -sfn "$new_release" /srv/madggardens/current
chown -h madggardens:madggardens /srv/madggardens/current
systemctl restart madggardens.service
```

Espera a que Node empiece a escuchar y valida:

```bash
systemctl is-active madggardens.service cloudflared-madggardens.service
curl --fail --silent --show-error http://127.0.0.1:3001/api/health
curl --fail --silent --show-error https://madggardens.ginkgosoft.es/api/health
npm run verify:deployment
```

`/api/ready` requiere `Authorization: Bearer <MONITORING_SECRET>`. Revisa además el recorrido crítico:
autenticación, alta con foto, moderación, edición, sugerencias y eliminación de cuenta.

No reinicies `lendin-api.service`, `cloudflared.service` ni MySQL durante este despliegue.

## 6. Rollback

Si falla el arranque o la validación, restaura el enlace anterior:

```bash
ln -sfn "$previous_release" /srv/madggardens/current
chown -h madggardens:madggardens /srv/madggardens/current
systemctl restart madggardens.service
curl --fail --silent --show-error http://127.0.0.1:3001/api/health
```

Conserva al menos la release anterior. No reviertas destructivamente una migración ya aplicada;
crea una migración correctora compatible.

## 7. Operación

- Comprueba `systemctl --failed`, el espacio en disco y los journals periódicamente.
- Supervisa `/api/health` y `/api/ready` desde fuera de la red local.
- Mantén copias de seguridad de Supabase con RPO y RTO documentados.
- Rota los secretos operativos y las claves de terceros.
- Prueba trimestralmente el rollback de aplicación y la restauración de datos.
