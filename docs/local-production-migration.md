# Migración de producción a `lendinserver`

Esta guía describe cómo ejecutar Madggardens en la máquina `192.168.1.75` y publicarla como
`https://madggardens.ginkgosoft.es` sin modificar ni interrumpir la aplicación Lendin que ya está en
servicio.

La migración se completó y el alojamiento anterior quedó retirado. Supabase y Upstash continúan
alojados en la nube; no se autoalojan como parte de esta instalación.

## 1. Objetivo y arquitectura

```text
Internet
   |
   v
madggardens.ginkgosoft.es (HTTPS en Cloudflare)
   |
   v
cloudflared-madggardens.service (túnel y token propios)
   |
   v
127.0.0.1:3001
   |
   v
madggardens.service (Node/Nitro)
   |-- Supabase alojado: PostgreSQL, Auth y Storage
   `-- Upstash Redis alojado: limitación de peticiones
```

El proceso existente permanece separado:

```text
cloudflared.service -> 127.0.0.1:8080 -> lendin-api.service -> MySQL
```

## 2. Estado comprobado de la máquina

Inventario observado el 13 de diciembre de 2026:

- Debian 13, 8 CPU, 21 GiB de RAM y aproximadamente 420 GiB libres.
- `lendin-api.service` está activo, habilitado al arrancar y escucha en `127.0.0.1:8080`.
- `cloudflared.service` está activo y habilitado al arrancar.
- MySQL está activo.
- La máquina no tiene Node.js, Docker, Nginx ni Caddy instalados.
- El cierre de la tapa está configurado para no suspender el equipo.
- Madggardens requiere Node.js 24 y genera `.output/server/index.mjs`.
- El build debe ejecutarse en Linux: `sharp` incluye dependencias nativas del sistema constructor.

El inventario es una referencia, no una invitación a cambiar esos servicios. Debe volver a
comprobarse antes de empezar.

## 3. Reglas de aislamiento no negociables

Durante esta migración:

1. No editar, detener, reiniciar, deshabilitar ni reemplazar:
   - `lendin-api.service`;
   - `cloudflared.service`;
   - `mysql.service`;
   - `/home/lendin/lendinme-back-py`;
   - `/etc/cloudflared/token`.
2. No usar el puerto `8080`. Madggardens utilizará exclusivamente `127.0.0.1:3001`.
3. No reutilizar el usuario `lendin` para ejecutar Madggardens.
4. No guardar secretos en Git, en el historial del shell ni en unidades `systemd` legibles por todos.
5. No abrir puertos en el router ni escuchar en `0.0.0.0`.
6. Conservar al menos una release local anterior hasta que la nueva supere todas las comprobaciones.
7. No aplicar migraciones destructivas a Supabase. Nunca ejecutar `npm run db:setup` contra
   producción.
8. Si una comprobación previa no coincide con esta guía, detenerse e investigar antes de continuar.

Aunque un único túnel puede publicar varios servicios, se utilizará un túnel y una unidad adicionales
para evitar tocar la configuración remota o el token del proyecto existente.

## 4. Fases de la migración

La secuencia segura es:

1. Preparar una release identificable y reproducible.
2. Inventariar y respaldar configuración, sin cambiar el servidor.
3. Preparar la zona DNS en Cloudflare sin cambiar todavía los nameservers.
4. Instalar Madggardens de forma aislada y probarla por `127.0.0.1:3001`.
5. Crear y probar un túnel separado.
6. Cambiar los nameservers del dominio.
7. Validar desde Internet.
8. Mantener la release local anterior durante un periodo de observación.
9. Retirar el alojamiento externo anterior cuando el servidor propio esté validado.

## 5. Preparar la release

El árbol de trabajo local contiene cambios sin confirmar. Antes de desplegar:

```powershell
git status --short
git diff --stat
npm ci
npm run typecheck
npm run lint
npm run test:run
npm run build
```

Revisar los cambios, confirmar solo los que deban formar parte de producción y publicar el commit en
el repositorio remoto. Registrar estos datos en el parte de migración:

```powershell
git branch --show-current
git rev-parse HEAD
git status --short
```

La salida final de `git status --short` debe estar vacía. La release debe proceder de un commit, no de
una copia informal del directorio de trabajo.

## 6. Inventario y respaldo previos

### 6.1 Comprobaciones de solo lectura en el servidor

Conectar por SSH y guardar la salida en el parte de migración:

```bash
hostnamectl
free -h
df -hT /
systemctl is-active lendin-api.service cloudflared.service mysql.service
systemctl is-enabled lendin-api.service cloudflared.service mysql.service
systemctl cat lendin-api.service
systemctl cat cloudflared.service
ss -lntup
curl --fail --silent --show-error http://127.0.0.1:8080/ || true
```

Un `404` de la raíz de la API Lendin puede ser normal; lo importante es que el proceso siga activo y
el puerto `8080` continúe escuchando.

Antes de crear nada, confirmar que los identificadores nuevos están libres:

```bash
getent passwd madggardens || true
test ! -e /srv/madggardens
test ! -e /etc/madggardens
test ! -e /etc/systemd/system/madggardens.service
test ! -e /etc/systemd/system/cloudflared-madggardens.service
test ! -e /etc/systemd/system/madggardens-cleanup.service
test ! -e /etc/systemd/system/madggardens-cleanup.timer
ss -lnt | grep ':3001 ' && exit 1 || true
ss -lnt | grep ':20242 ' && exit 1 || true
```

Si cualquiera de esos nombres o puertos ya se usa, no sobrescribirlo: elegir otro identificador y
actualizar toda esta guía coherentemente.

### 6.2 DNS y servicios externos

Antes de cambiar DNS:

1. Exportar o capturar todos los registros de la zona en Hostinger.
2. Registrar los nameservers actuales.
3. Identificar y copiar registros `A`, `AAAA`, `CNAME`, `MX`, `TXT`, `CAA`, DKIM, SPF y DMARC.
4. Documentar la configuración actual de Supabase Auth, MapTiler, Cloudflare y Upstash.
5. Confirmar que se tiene acceso administrativo a Cloudflare y al registrador del dominio.

No copiar a este documento claves, tokens ni contraseñas.

## 7. Preparar DNS en Cloudflare

Actualmente `ginkgosoft.es` usa nameservers de `dns-parking.com`. Para usar Cloudflare Tunnel con un
plan gratuito se recomienda convertir Cloudflare en DNS autoritativo de la zona.

1. Añadir `ginkgosoft.es` a la cuenta de Cloudflare que administrará el nuevo túnel.
2. Importar o recrear todos los registros existentes.
3. Comparar uno por uno la zona de Hostinger y la zona preparada en Cloudflare.
4. No cambiar todavía los nameservers.
5. Si existe DNSSEC en el registrador, seguir el procedimiento de Cloudflare para evitar una
   delegación inválida. No mantener un registro DS antiguo después del cambio.
6. Conservar anotados los nameservers anteriores para poder revertir la delegación.

Antes del cambio, consultar directamente los nameservers asignados por Cloudflare para comprobar que
la zona contiene los registros esperados:

```bash
dig @NAMESERVER_CLOUDFLARE ginkgosoft.es SOA
dig @NAMESERVER_CLOUDFLARE ginkgosoft.es MX
dig @NAMESERVER_CLOUDFLARE ginkgosoft.es TXT
dig @NAMESERVER_CLOUDFLARE www.ginkgosoft.es CNAME
```

Sustituir `NAMESERVER_CLOUDFLARE` por cada nameserver asignado. No continuar si faltan registros de
correo u otros servicios existentes.

## 8. Preparar el servidor de forma aislada

### 8.1 Usuario y directorios

Crear un usuario de sistema sin shell interactivo y directorios exclusivos:

```bash
sudo useradd --system --home-dir /srv/madggardens --create-home --shell /usr/sbin/nologin madggardens
sudo install -d -o root -g madggardens -m 0750 /etc/madggardens
sudo install -d -o madggardens -g madggardens -m 0750 /srv/madggardens/releases
sudo install -d -o madggardens -g madggardens -m 0750 /srv/madggardens/shared
```

No añadir el nuevo usuario a los grupos de `lendin`, MySQL, Docker ni `sudo`.

### 8.2 Node.js 24 aislado

Instalar una versión concreta y soportada de Node.js 24 para Linux x64 bajo `/opt`, verificando el
checksum oficial. No reemplazar binarios de otros proyectos ni crear un `/usr/bin/node` global sin
revisar antes su impacto.

Ruta recomendada:

```text
/opt/node-v24.x.y-linux-x64/
/opt/node-v24 -> /opt/node-v24.x.y-linux-x64
```

Comprobarla mediante:

```bash
/opt/node-v24/bin/node --version
/opt/node-v24/bin/npm --version
```

La versión mayor debe ser `24`. Registrar la versión exacta instalada para poder reproducir el
despliegue.

### 8.3 Obtener el código

Si el repositorio es privado, configurar una deploy key de GitHub de solo lectura para el usuario
`madggardens` y usar la URL SSH `git@github.com:madggardens/madggardens.git` en el comando siguiente.
Si es público, se puede conservar la URL HTTPS. No copiar una clave SSH personal al servidor.

Crear un directorio de release cuyo nombre sea el hash del commit:

```bash
sudo -u madggardens git clone --no-checkout https://github.com/madggardens/madggardens.git /srv/madggardens/releases/COMMIT
sudo -u madggardens git -C /srv/madggardens/releases/COMMIT checkout --detach COMMIT
sudo -u madggardens git -C /srv/madggardens/releases/COMMIT status --short
```

Sustituir ambos `COMMIT` por el hash verificado. La última salida debe estar vacía.

## 9. Variables de entorno

Crear `/etc/madggardens/madggardens.env` a partir de este esquema, sustituyendo todos los valores de
ejemplo. Las variables `VITE_*` se incorporan al cliente durante el build; no pueden modificarse
después sin reconstruir.

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=3001

VITE_SUPABASE_URL=https://PROYECTO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=CLAVE_PUBLICA
VITE_MAPTILER_KEY=CLAVE_PUBLICA_RESTRINGIDA_AL_DOMINIO
VITE_MAP_TILE_URL=https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=CLAVE_PUBLICA_RESTRINGIDA_AL_DOMINIO
VITE_GOOGLE_ANALYTICS_ID=G-IDENTIFICADOR_DEL_FLUJO_WEB

SUPABASE_URL=https://PROYECTO.supabase.co
SUPABASE_SECRET_KEY=CLAVE_SECRETA_DEL_SERVIDOR
APP_BASE_URL=https://madggardens.ginkgosoft.es
ALLOWED_ORIGINS=https://madggardens.ginkgosoft.es

UPSTASH_REDIS_REST_URL=https://INSTANCIA.upstash.io
UPSTASH_REDIS_REST_TOKEN=TOKEN_SECRETO

CURSOR_SIGNING_SECRET=SECRETO_ALEATORIO_DE_32_O_MAS_CARACTERES
CRON_SECRET=OTRO_SECRETO_ALEATORIO_DE_32_O_MAS_CARACTERES
MONITORING_SECRET=OTRO_SECRETO_ALEATORIO_DE_32_O_MAS_CARACTERES
```

Los tres secretos operativos deben ser diferentes. Generarlos fuera del historial del shell con un
gestor de contraseñas o un procedimiento seguro equivalente.

Aplicar permisos:

```bash
sudo chown root:madggardens /etc/madggardens/madggardens.env
sudo chmod 0640 /etc/madggardens/madggardens.env
```

Validar sin imprimir secretos:

```bash
cd /srv/madggardens/releases/COMMIT
sudo -u madggardens env PATH=/opt/node-v24/bin:/usr/bin:/bin /opt/node-v24/bin/npm ci
sudo -u madggardens env PATH=/opt/node-v24/bin:/usr/bin:/bin /opt/node-v24/bin/npm run check:deploy-env -- --env-file=/etc/madggardens/madggardens.env
```

## 10. Construir la release en Debian

Cargar las variables únicamente para el proceso de build:

```bash
cd /srv/madggardens/releases/COMMIT
sudo -u madggardens bash -c 'set -a; . /etc/madggardens/madggardens.env; set +a; PATH=/opt/node-v24/bin:$PATH npm run build'
test -f /srv/madggardens/releases/COMMIT/.output/server/index.mjs
```

No copiar el directorio `.output` generado en Windows. Confirmar que el build de Linux ha trazado la
variante Linux de `sharp`, no `sharp-win32-x64`.

Activar la release solo después de que el build termine correctamente:

```bash
sudo ln -sfn /srv/madggardens/releases/COMMIT /srv/madggardens/current
sudo chown -h madggardens:madggardens /srv/madggardens/current
```

## 11. Servicio `systemd` de Madggardens

Crear `/etc/systemd/system/madggardens.service`:

```ini
[Unit]
Description=Madggardens web application
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=madggardens
Group=madggardens
WorkingDirectory=/srv/madggardens/current
EnvironmentFile=/etc/madggardens/madggardens.env
ExecStart=/opt/node-v24/bin/node /srv/madggardens/current/.output/server/index.mjs
Restart=always
RestartSec=5
TimeoutStopSec=30
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true

[Install]
WantedBy=multi-user.target
```

Revisar y arrancar exclusivamente el nuevo servicio:

```bash
sudo systemd-analyze verify /etc/systemd/system/madggardens.service
sudo systemctl daemon-reload
sudo systemctl enable --now madggardens.service
systemctl status madggardens.service --no-pager
curl --fail --silent --show-error http://127.0.0.1:3001/api/health
```

Después, confirmar que el proyecto anterior sigue intacto:

```bash
systemctl is-active lendin-api.service cloudflared.service mysql.service
ss -lntup | grep -E ':(3001|8080|3306)\b'
```

Los dos servicios de aplicación deben escuchar en puertos distintos y Madggardens debe escuchar solo
en `127.0.0.1`.

## 12. Ejecutar la limpieza programada

Un timer propio llama diariamente a `/api/cron/cleanup` sin depender de una plataforma externa.

Crear `/etc/madggardens/cleanup.curl.conf` con el secreto real:

```text
url = "http://127.0.0.1:3001/api/cron/cleanup"
request = "GET"
header = "Authorization: Bearer SECRETO_CRON_REAL"
fail
silent
show-error
```

Proteger el archivo:

```bash
sudo chown root:root /etc/madggardens/cleanup.curl.conf
sudo chmod 0600 /etc/madggardens/cleanup.curl.conf
```

Crear `/etc/systemd/system/madggardens-cleanup.service`:

```ini
[Unit]
Description=Madggardens daily cleanup
After=madggardens.service
Requires=madggardens.service

[Service]
Type=oneshot
ExecStart=/usr/bin/curl --config /etc/madggardens/cleanup.curl.conf
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
```

Crear `/etc/systemd/system/madggardens-cleanup.timer`:

```ini
[Unit]
Description=Run Madggardens cleanup daily

[Timer]
OnCalendar=*-*-* 03:15:00 Europe/Madrid
Persistent=true
RandomizedDelaySec=300
Unit=madggardens-cleanup.service

[Install]
WantedBy=timers.target
```

Validar y probar una vez antes de habilitar el timer:

```bash
sudo systemd-analyze verify /etc/systemd/system/madggardens-cleanup.service
sudo systemd-analyze verify /etc/systemd/system/madggardens-cleanup.timer
sudo systemctl daemon-reload
sudo systemctl start madggardens-cleanup.service
systemctl status madggardens-cleanup.service --no-pager
sudo systemctl enable --now madggardens-cleanup.timer
systemctl list-timers madggardens-cleanup.timer --no-pager
```

No modificar los timers `lendin-*` existentes.

## 13. Túnel de Cloudflare independiente

El despliegue actual utiliza un túnel administrado mediante certificado y un archivo de credenciales
propio. No comparte el token ni la unidad del proyecto anterior.

```bash
sudo cloudflared tunnel login
sudo cloudflared tunnel create madggardens-production
sudo cloudflared tunnel route dns madggardens-production madggardens.ginkgosoft.es
```

La autorización de `tunnel login` debe hacerse sobre la zona `ginkgosoft.es`. El comando `create`
genera un JSON de credenciales en `/root/.cloudflared/<TUNNEL_ID>.json`. Instalarlo sin mostrar su
contenido:

```bash
sudo install -o root -g root -m 0600 \
  /root/.cloudflared/<TUNNEL_ID>.json \
  /etc/cloudflared/<TUNNEL_ID>.json
```

La configuración instalada es `/etc/cloudflared/madggardens.yml` y contiene una única ruta pública:
`madggardens.ginkgosoft.es` hacia `http://127.0.0.1:3001`, seguida de una regla final `http_status:404`.
No se añade una política de Cloudflare Access porque la web es pública.

Los archivos fuente reproducibles están en:

- `deploy/cloudflared-madggardens.yml`;
- `deploy/cloudflared-madggardens.service`.

La unidad independiente instalada en `/etc/systemd/system/cloudflared-madggardens.service` ejecuta:

```ini
ExecStart=/usr/bin/cloudflared --no-autoupdate --metrics 127.0.0.1:20242 --config /etc/cloudflared/madggardens.yml tunnel run
```

Validar y arrancar solo el conector nuevo:

```bash
sudo systemd-analyze verify /etc/systemd/system/cloudflared-madggardens.service
sudo systemctl daemon-reload
sudo systemctl enable --now cloudflared-madggardens.service
systemctl status cloudflared-madggardens.service --no-pager
curl --fail --silent --show-error https://madggardens.ginkgosoft.es/api/health
```

No ejecutar `cloudflared service install`, porque podría intentar administrar la unidad
`cloudflared.service` existente. No ejecutar `systemctl restart cloudflared.service`.

Verificar otra vez la convivencia:

```bash
systemctl is-active lendin-api.service cloudflared.service mysql.service
systemctl is-active madggardens.service cloudflared-madggardens.service
ss -lntup | grep -E ':(3001|8080|20241|20242)\b'
```

## 14. Configurar Supabase y MapTiler

Antes de la prueba pública:

1. En Supabase Auth, establecer la Site URL en
   `https://madggardens.ginkgosoft.es`.
2. Añadir `https://madggardens.ginkgosoft.es/cuenta` a la lista de redirecciones permitidas. La
   aplicación utiliza `/cuenta` para magic link y OAuth.
3. Retirar de Supabase las redirecciones de alojamientos que ya no se utilicen.
4. Si se usa Google OAuth, conservar el callback de Supabase
   `https://PROYECTO.supabase.co/auth/v1/callback` en Google Cloud.
5. Añadir `https://madggardens.ginkgosoft.es` a los orígenes permitidos de la clave MapTiler.
6. Mantener las credenciales de Supabase y Upstash existentes; no migrar datos ni crear una segunda
   base durante este cambio de alojamiento.

## 15. Cambiar los nameservers

Solo realizar esta fase cuando:

- Madggardens responde correctamente en `127.0.0.1:3001`;
- ambos túneles están activos;
- Cloudflare contiene todos los registros DNS existentes;
- la aplicación responde desde el servidor propio y existe una release local anterior;
- se ha registrado el procedimiento de rollback.

En el registrador, cambiar los nameservers de `ginkgosoft.es` por los asignados por Cloudflare. No
borrar la zona antigua de Hostinger durante el periodo de observación.

Supervisar la delegación:

```bash
dig ginkgosoft.es NS
dig madggardens.ginkgosoft.es CNAME
curl --fail --silent --show-error https://madggardens.ginkgosoft.es/api/health
```

La propagación puede ser gradual. No alternar repetidamente los nameservers: esperar y comprobar con
varios resolvers antes de concluir que hay un fallo.

## 16. Validación de producción

### 16.1 Automática

Desde un equipo distinto al servidor, cargar `APP_BASE_URL` y `MONITORING_SECRET` de forma segura y
ejecutar:

```bash
npm run verify:deployment
```

También comprobar:

```bash
curl -I https://madggardens.ginkgosoft.es/
curl --fail --silent --show-error https://madggardens.ginkgosoft.es/api/health
```

### 16.2 Funcional

Completar manualmente:

- carga de la página y el mapa;
- magic link por correo;
- inicio de sesión con Google, si está habilitado;
- alta de un jardín con fotografía;
- aparición en el mapa después de moderación;
- edición y sustitución de fotografías;
- sugerencias y moderación;
- cierre de sesión y nueva autenticación;
- ejecución correcta de `madggardens-cleanup.service`.

### 16.3 Convivencia

Confirmar que no se ha degradado el proyecto anterior:

```bash
systemctl is-active lendin-api.service cloudflared.service mysql.service
systemctl --failed --no-pager
journalctl -u lendin-api.service --since '30 minutes ago' --no-pager
journalctl -u cloudflared.service --since '30 minutes ago' --no-pager
journalctl -u madggardens.service --since '30 minutes ago' --no-pager
journalctl -u cloudflared-madggardens.service --since '30 minutes ago' --no-pager
```

## 17. Actualizaciones posteriores

Cada despliegue debe crear una release nueva, nunca modificar `current` en sitio:

1. Crear `/srv/madggardens/releases/NUEVO_COMMIT`.
2. Hacer checkout en modo detached del commit aprobado.
3. Ejecutar `npm ci`, validar el entorno y construir en Debian.
4. Probar el artefacto en un puerto temporal si el cambio es de riesgo alto.
5. Anotar el destino actual de `/srv/madggardens/current`.
6. Cambiar atómicamente el enlace `current`.
7. Reiniciar únicamente `madggardens.service`.
8. Validar salud y recorrido crítico.
9. Conservar al menos la release anterior para rollback.

Nunca reiniciar `lendin-api.service`, `cloudflared.service` o MySQL como parte de un despliegue de
Madggardens.

## 18. Rollback

### 18.1 Fallo de una nueva release

Volver a apuntar `current` a la release anterior y reiniciar solo Madggardens:

```bash
sudo ln -sfn /srv/madggardens/releases/COMMIT_ANTERIOR /srv/madggardens/current
sudo chown -h madggardens:madggardens /srv/madggardens/current
sudo systemctl restart madggardens.service
curl --fail --silent --show-error http://127.0.0.1:3001/api/health
```

### 18.2 Fallo del túnel nuevo

Detener únicamente el conector nuevo y mantener la aplicación local para diagnosticar:

```bash
sudo systemctl stop cloudflared-madggardens.service
systemctl is-active cloudflared.service lendin-api.service mysql.service
```

No detener el túnel existente.

### 18.3 Fallo de la delegación DNS

Si se confirma que Cloudflare no sirve correctamente la zona completa:

1. Restaurar en el registrador los nameservers anteriores anotados.
2. No borrar la zona de Cloudflare hasta completar el diagnóstico.
3. Comprobar especialmente correo, web y registros TXT.
4. Mantener activa la última release local sana durante la recuperación.

La reversión de nameservers también puede tardar en propagarse.

### 18.4 Retirada completa de Madggardens del servidor

Esta operación requiere una decisión explícita. Si se aprueba, primero deshabilitar solo las unidades
nuevas:

```bash
sudo systemctl disable --now madggardens-cleanup.timer
sudo systemctl disable --now cloudflared-madggardens.service
sudo systemctl disable --now madggardens.service
```

No borrar directorios, tokens ni unidades hasta confirmar que ya no se necesita rollback. No tocar las
unidades del proyecto anterior.

## 19. Seguridad y operación posterior

Después de la migración:

- cambiar la contraseña compartida durante el diagnóstico;
- instalar una clave SSH individual y valorar deshabilitar el acceso SSH por contraseña;
- restringir el acceso a secretos a `root` y al grupo `madggardens`;
- revisar periódicamente `systemctl --failed` y el espacio en disco;
- vigilar `/api/health` y `/api/ready` desde fuera de la red doméstica;
- mantener Debian, Node.js y `cloudflared` actualizados mediante ventanas de mantenimiento;
- documentar y probar copias de seguridad de Supabase;
- recordar que Supabase Free puede pausar proyectos con poca actividad y no ofrece las mismas
  garantías de backup que un plan de producción;
- revisar por separado si MySQL necesita escuchar en todas las interfaces; no cambiarlo durante esta
  migración.

## 20. Lista final de aceptación

- [ ] La release corresponde a un commit limpio, publicado y probado.
- [ ] `lendin-api.service`, `cloudflared.service` y MySQL siguen activos.
- [ ] Madggardens se ejecuta con el usuario `madggardens`.
- [ ] Madggardens escucha únicamente en `127.0.0.1:3001`.
- [ ] El túnel nuevo utiliza un token y una unidad independientes.
- [ ] No se ha abierto ningún puerto del router.
- [ ] Los secretos están fuera de Git y con permisos restrictivos.
- [ ] El timer diario se ejecuta y queda registrado en el journal.
- [ ] La zona DNS de Cloudflare contiene todos los registros previos.
- [ ] Supabase permite las redirecciones del nuevo dominio.
- [ ] MapTiler permite el nuevo origen.
- [ ] `/api/health` y `/api/ready` funcionan a través de HTTPS.
- [ ] Autenticación, fotografías, mapa y moderación funcionan.
- [ ] Existe una release anterior y un procedimiento de rollback probado.
- [x] El alojamiento externo anterior está desvinculado del repositorio.
