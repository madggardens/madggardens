# Plan de migración de Supabase alojado a Supabase autoalojado

- Estado: **migración ejecutada; backup periódico pendiente**
- Servidor objetivo: `lendinserver` (`192.168.1.75`)
- Inventario SSH realizado: 19 de diciembre de 2026

Este documento conserva el plan y registra el resultado de la migración reversible de PostgreSQL,
Auth y Storage desde Supabase Platform hacia una instalación oficial autoalojada con Docker.

## 0. Resultado de la ejecución

- Supabase Self-Hosting `v0.8.6` está instalado en `/srv/supabase` y gestionado por
  `supabase.service`; sus servicios están activos y Supabase Auth está saludable.
- PostgreSQL, Studio y los puertos internos no están publicados en Internet. La API sale por un
  túnel Cloudflare dedicado en `https://supabase-madggardens.ginkgosoft.es`.
- Se migraron 1 usuario, 4 jardines, 13 fotos, 2 buckets y 39 objetos. Los archivos de Storage
  suman 61.426.852 bytes y se validó una descarga pública real.
- Google OAuth está configurado en Auth y el cliente de Google conserva el callback remoto y añade
  el callback autoalojado. El flujo de autorización responde con redirección a Google.
- Madggardens está construida y activa contra la instancia autoalojada. `/api/health`, `/api/ready`,
  el dominio público, Auth y Storage superan las pruebas de humo.
- La release y la configuración anteriores se conservan para rollback. El proyecto de Supabase
  Platform no se ha eliminado.
- Los dumps de migración se conservan bajo `/srv/supabase-migration-production`, pero la tarea
  periódica, el destino externo y el ensayo de restauración quedan pendientes por petición expresa.
- El SMTP de producción está configurado con Resend y usa `Guerrilla Gardens Madrid
<no-reply@ginkgosoft.es>` como remitente. El dominio está verificado mediante SPF y DKIM.
- Supabase Auth utiliza seis plantillas HTML en castellano, con la identidad visual de la aplicación,
  servidas exclusivamente dentro de la red Docker por `supabase-templates`. La autenticación SMTP,
  el acceso a todas las plantillas y la salud de Auth están validados.

## 1. Recomendación

El servidor tiene recursos suficientes y la aplicación ya depende de las APIs, roles, RLS, Auth,
Storage y PostGIS de Supabase. La opción de menor riesgo es **mantener Supabase y autoalojarlo**, no
reescribir Madggardens para otra plataforma.

La instalación debe:

- usar la distribución oficial de Supabase Self-Hosting con una versión fijada, no `latest`;
- ejecutarse separada de Lendin y de la aplicación Node existente;
- publicar únicamente la API de Supabase mediante un túnel dedicado de Cloudflare;
- mantener Studio y PostgreSQL fuera de Internet;
- conservar el proyecto alojado sin modificaciones durante el periodo de rollback;
- disponer de una copia cifrada fuera del único disco del servidor antes del corte.

No debe usarse `supabase start` como servicio de producción. Ese stack es para desarrollo y pruebas.

## 2. Inventario observado por SSH

La inspección fue de solo lectura. No se instaló, detuvo, reinició ni modificó ningún servicio.

| Elemento              | Estado observado                                                         |
| --------------------- | ------------------------------------------------------------------------ |
| Sistema               | Debian 13 `trixie`, kernel 6.12, x86-64                                  |
| Equipo                | HP 255 G7 Notebook PC                                                    |
| CPU                   | AMD Ryzen 5 3500U, 4 núcleos/8 hilos                                     |
| Memoria               | 21 GiB visibles, 19 GiB disponibles durante la inspección                |
| Disco                 | NVMe de 476,9 GB; raíz ext4 de 446 GB                                    |
| Espacio raíz          | 14 GB usados, 411 GB libres                                              |
| Swap                  | 21,9 GB                                                                  |
| Actividad             | 122 días de uptime; carga 0,02/0,05/0,01                                 |
| Docker/containerd     | No instalados                                                            |
| Cliente PostgreSQL    | `psql` y `pg_dump` no instalados                                         |
| Copia de archivos     | `rclone` y `restic` no instalados                                        |
| Supabase previo       | No existen `/srv/supabase` ni `/etc/supabase`                            |
| Puertos candidatos    | 5432, 6543, 8000, 8443, 3000 y 3002 libres                               |
| Madggardens           | `madggardens.service` activo en `127.0.0.1:3001`                         |
| Túnel Madggardens     | `cloudflared-madggardens.service` activo                                 |
| Lendin                | `lendin-api.service`, `cloudflared.service` y MySQL activos              |
| Salud pública         | `/api/health` correcto localmente y desde el dominio público             |
| Servicios fallidos    | Ninguno observado                                                        |
| Acceso administrativo | `su` verificado: permite obtener `uid=0(root)`; `sudo` no está instalado |

La máquina supera los requisitos recomendados de Supabase para cargas pequeñas/medias. El límite
práctico no será la RAM, sino el disco único, la conexión doméstica, la alimentación y la ausencia
inicial de backups externos.

## 3. Dependencias específicas de Madggardens

La migración debe preservar y validar expresamente:

- PostgreSQL 17 y la extensión PostGIS en el esquema `extensions`;
- las migraciones versionadas de `supabase/migrations`;
- usuarios, identidades, sesiones y factores de `auth`;
- magic links por correo y Google OAuth;
- los buckets `garden-originals` (privado) y `garden-public` (público);
- el límite de 10 MiB y los MIME permitidos de ambos buckets;
- objetos físicos de Storage, no solo sus filas de metadatos;
- claves publicable y secreta nuevas, y todas las variables de la aplicación;
- políticas RLS, funciones, triggers, grants y roles;
- el servicio diario de limpieza de Madggardens;
- el acceso de la API Node a Storage y a las RPC con `service_role`.

La aplicación almacena normalmente dos representaciones: original privado y derivado WebP público.
El cálculo de capacidad debe contar ambas, además de PostgreSQL y backups.

## 4. Arquitectura objetivo

```text
Internet
   |
   +-- madggardens.ginkgosoft.es
   |      `-- cloudflared-madggardens -> 127.0.0.1:3001 -> Node/Nitro
   |
   `-- supabase-madggardens.ginkgosoft.es
          `-- cloudflared-supabase -> 127.0.0.1:8000 -> Kong/API Supabase
                                                        |-- Auth
                                                        |-- PostgREST
                                                        |-- Storage
                                                        `-- Realtime, si se conserva

Solo localhost/red Docker:
   PostgreSQL 17 + PostGIS
   Supabase Studio
   Supavisor/pooler

Datos persistentes:
   /srv/supabase/data/postgres
   /srv/supabase/data/storage

Configuración y secretos, solo root:
   /etc/supabase/
```

No se abrirán puertos en el router. PostgreSQL, Studio y el socket Docker no se publicarán mediante
Cloudflare. Studio se administrará por túnel SSH local cuando sea necesario.

Se recomienda un túnel y una unidad `cloudflared-supabase.service` independientes para no editar ni
reiniciar los túneles de Madggardens o Lendin durante las pruebas.

## 5. Coste real

### Qué es gratuito

- El código autoalojado de Supabase es open source y no cobra por usuarios, peticiones, base de
  datos, Storage ni transferencia.
- No se necesita contratar el plan Pro de Supabase para ejecutar el stack propio.
- No hay una cuota artificial de 1 GB: el límite pasa a ser el almacenamiento provisionado.

### Qué no es gratuito

- electricidad y desgaste del servidor y su NVMe;
- conexión a Internet y posibles cortes o cambios de IP;
- dominio, correo SMTP y cualquier servicio externo contratado;
- un destino externo de backup o un segundo dispositivo;
- administración: actualizaciones, parches, vigilancia y recuperación;
- pérdida de las copias gestionadas, PITR, SLA y soporte de la plataforma alojada.

Como el equipo y la conexión ya existen, el coste monetario incremental puede ser bajo, pero **no es
coste cero**. El mínimo responsable es pagar o aportar un segundo destino de backup. Una copia en
otra carpeta del mismo NVMe no es un backup.

## 6. Capacidad propuesta

No se debe entregar todo el disco a Storage. Como punto de partida:

- 60 GB reservados para sistema, imágenes Docker, logs y crecimiento de PostgreSQL;
- 250 GB como límite operativo inicial para Storage;
- el resto como margen temporal local para exportaciones y mantenimiento;
- alerta al 70 %, alerta crítica al 80 % y bloqueo planificado antes del 90 %.

Con 250 GB y fotos originales de 4–5 MB, el máximo teórico sería 50.000–62.500 originales. Al contar
el WebP público, metadatos y margen, una previsión conservadora es **35.000–45.000 fotos completas**.
La capacidad final dependerá del tamaño real de los derivados.

Los backups externos necesitan capacidad adicional y una política de retención independiente.

## 7. Decisiones y pendientes operativos

Estado de los puntos que requerían decisión:

1. ~~Acceso administrativo para instalar Docker y unidades systemd.~~ Resuelto: se verificó acceso
   `root` mediante `su`. La contraseña no debe guardarse en el repositorio ni en scripts.
2. **Pendiente:** destino de backup fuera del NVMe: NAS, disco externo rotado o almacenamiento
   remoto cifrado.
3. Resuelto: SMTP de producción configurado con Resend y dominio verificado.
4. Resuelto: credenciales existentes de Google OAuth migradas y callback nuevo añadido.
5. Resuelto: nombre público definitivo `supabase-madggardens.ginkgosoft.es`.
6. Resuelto: corte final ejecutado con una release separada y rollback preparado.
7. Retención del proyecto remoto durante al menos 14 días después del corte.
8. Responsable y periodicidad de actualizaciones y pruebas de restauración.

La contraseña SSH compartida para esta revisión debe rotarse. Para operación normal se recomienda
una clave SSH individual y desactivar el acceso por contraseña una vez comprobado el acceso de
emergencia.

## 8. Fases de ejecución

### Fase 0: registrar el origen sin exponer secretos

Recoger desde el proyecto remoto:

- versión exacta de PostgreSQL y extensiones instaladas;
- recuentos por tabla, usuarios, identidades, sesiones y buckets;
- número y bytes de objetos por bucket;
- proveedores Auth, URLs de redirección y plantillas de correo;
- configuración de Realtime, SMTP y Google OAuth;
- migraciones aplicadas frente a las versionadas en Git;
- uso de Vault, cron, webhooks y funciones Edge, aunque se espere que sea nulo.

Los valores secretos no se pegarán en el parte de migración ni en comandos que queden en el
historial. Se guardarán directamente en archivos con permisos `0600`.

### Fase 1: backup verificable del origen

Usar Supabase CLI actualizado para generar tres exportaciones separadas:

```bash
supabase db dump --remote="$REMOTE_DB_URL" -f roles.sql --role-only
supabase db dump --remote="$REMOTE_DB_URL" -f schema.sql
supabase db dump --remote="$REMOTE_DB_URL" -f data.sql --use-copy --data-only \
  -x storage.buckets_vectors -x storage.vector_indexes -x storage.buckets_analytics
supabase db dump --remote="$REMOTE_DB_URL" -f auth_storage.sql --schema auth,storage
```

Estos comandos requieren Supabase CLI 3.6.0 o posterior. Revisar la sintaxis exacta contra la
versión instalada antes de ejecutar. Extraer de `auth_storage.sql` solamente políticas y triggers
personalizados; no restaurar directamente las definiciones completas de los esquemas gestionados
`auth` y `storage`.

Además:

- inventariar Storage por API/S3 y generar un manifiesto de ruta, tamaño y, cuando sea viable, hash;
- exportar por separado cualquier configuración de cron o Vault;
- cifrar las copias antes de sacarlas del equipo de trabajo;
- copiar el conjunto a un destino externo;
- ejecutar una restauración de ensayo antes del corte.

El dump de PostgreSQL conserva los metadatos de Storage, pero **no contiene los archivos**.

### Fase 2: preparar el host sin afectar producción

Con acceso administrativo:

1. Actualizar los paquetes de seguridad acordados.
2. Instalar Docker Engine y Compose desde su repositorio oficial.
3. Crear directorios de configuración, datos y backup con propietarios restrictivos.
4. Descargar una release oficial de Supabase Self-Hosting y fijar su versión.
5. Generar claves y contraseñas nuevas; nunca reutilizar las del proyecto alojado.
6. Fijar reinicio automático y límites razonables de logs.
7. Confirmar que todos los puertos publicados se enlazan a `127.0.0.1`.
8. No habilitar Analytics/Logflare inicialmente; reduce consumo y complejidad.

Realtime y Edge Runtime no aparecen como dependencias activas de Madggardens. Se mantendrán durante
la primera restauración por compatibilidad y solo se retirarán después de pruebas específicas.

No modificar ni reiniciar:

- `lendin-api.service`;
- `cloudflared.service`;
- `mysql.service`;
- `madggardens.service` durante la preparación;
- `cloudflared-madggardens.service` durante la preparación.

### Fase 3: configurar Supabase aislado

Configurar, todavía sin DNS público:

- PostgreSQL 17 y PostGIS;
- Auth con URL del sitio, redirects exactos, SMTP y Google;
- Storage local con protocolo S3 habilitado;
- buckets y límites definidos por las migraciones del repositorio;
- API pública en un puerto loopback temporal;
- Studio únicamente por túnel SSH;
- comprobaciones de salud de todos los contenedores.

La clave JWT, clave publicable y clave secreta serán nuevas. Nunca se expondrá la clave secreta en
el navegador.

### Fase 4: restauración de ensayo

Sobre la instancia aislada y vacía:

1. Permitir que Auth y Storage creen y migren primero sus propios esquemas.
2. Crear `privileges.sql` para revocar los privilegios por defecto de `anon`, `authenticated` y
   `service_role` sobre nuevas tablas, secuencias y funciones de `public`. Esto evita que el destino
   autoalojado exponga más objetos que el proyecto Platform.
3. Restaurar, en este orden, `privileges.sql`, roles, esquema y datos en una única transacción con
   `ON_ERROR_STOP=1`; desactivar triggers durante la carga de datos con
   `SET session_replication_role = replica`.
4. Aplicar las políticas y triggers personalizados extraídos de `auth` y `storage`.
5. Comparar `\ddp public` y `\dp public.*` entre origen y destino.
6. Verificar que PostGIS está en el esquema esperado.
7. Copiar objetos de ambos buckets mediante los endpoints S3 y `rclone copy --ignore-times
--metadata`. `--ignore-times` es necesario porque el restore ya crea los metadatos de objetos y,
   sin él, rclone puede creer erróneamente que los archivos físicos ya existen.
8. No copiar archivos directamente a `volumes/storage`: la estructura interna no corresponde a una
   descarga normal y se rompería la coherencia de Storage.
9. Comparar manifiestos, cantidades y bytes, y ejecutar `rclone check --download` cuando el volumen
   lo permita para validar el contenido real, no solo el listado de metadatos.
10. Ejecutar las pruebas SQL del repositorio contra un entorno de prueba equivalente.
11. Comprobar RLS con usuarios anon, authenticated y service_role.

Los usuarios y contraseñas se conservan al restaurar `auth`. Los tokens de acceso firmados por el
proyecto remoto no serán válidos con las claves nuevas. Para un corte predecible se recomienda
invalidar las sesiones restauradas y pedir un nuevo acceso; si se decide conservar refresh tokens,
hay que probar el refresco real antes del corte.

### Fase 5: pruebas de aplicación antes del corte

Crear un hostname temporal protegido o usar resolución local controlada. Construir una release de
Madggardens con:

- `VITE_SUPABASE_URL` y `SUPABASE_URL` apuntando a la instancia nueva;
- clave publicable nueva en cliente;
- clave secreta nueva únicamente en servidor;
- callbacks Auth/OAuth y orígenes permitidos coherentes.

Validar como mínimo:

- mapa y consultas PostGIS;
- magic link y Google OAuth;
- alta de jardín con 1–5 fotografías;
- privacidad del original y acceso al WebP público;
- moderación, edición, sugerencias y comentarios;
- eliminación de cuenta y eliminación física de objetos;
- ejecución del cleanup diario;
- límites de archivo, MIME y permisos RLS;
- reinicio completo del host y recuperación automática del stack.

### Fase 6: ensayo de backup y recuperación

Antes de producción:

- crear backup lógico cifrado de PostgreSQL;
- crear copia externa de Storage y configuración;
- destruir una instancia de ensayo y restaurarla desde cero;
- documentar duración y errores;
- fijar inicialmente RPO de 24 horas y RTO de 4 horas, revisables tras el ensayo.

No se considera terminado el backup hasta demostrar una restauración.

### Fase 7: corte final con pausa de escrituras

Programar una ventana breve:

1. Anunciar mantenimiento.
2. Detener temporalmente `madggardens.service` para impedir nuevas escrituras.
3. Hacer dump final de base de datos y sincronización final de Storage.
4. Restaurar el delta/conjunto final en la instancia nueva.
5. Repetir recuentos y validación de objetos.
6. Publicar el hostname definitivo del Supabase autoalojado.
7. Actualizar de forma atómica el archivo de entorno de Madggardens.
8. Construir/activar la release con la URL pública nueva.
9. Iniciar la aplicación y ejecutar pruebas de humo.
10. Mantener el proyecto remoto intacto y sin nuevas escrituras.

La URL de Supabase forma parte del bundle Vite, por lo que no basta con cambiar una variable del
servicio: es necesaria una nueva build de la aplicación.

### Fase 8: observación y retirada diferida

Durante al menos 14 días:

- conservar el proyecto remoto sin borrar ni degradar;
- revisar espacio, memoria, reinicios, errores 5xx, Auth y Storage;
- comprobar cada backup diario y una restauración adicional;
- registrar tamaño diario de PostgreSQL y ambos buckets;
- probar acceso desde fuera de la red doméstica.

Solo después de la aceptación se podrá valorar pausar el proyecto remoto. No eliminarlo hasta contar
con dos copias independientes y una restauración demostrada.

## 9. Rollback

Mientras el origen siga intacto, el rollback consiste en:

1. detener escrituras brevemente;
2. restaurar en la aplicación las URL y claves remotas anteriores desde el gestor seguro;
3. reconstruir y activar la última release que apuntaba al proyecto remoto;
4. arrancar y validar Madggardens;
5. conservar los datos creados en la instancia propia para conciliarlos manualmente.

Si se aceptan escrituras en el nuevo sistema antes del rollback, el retorno ya no es un simple cambio
de variables: habrá que migrar esas escrituras de vuelta. Por eso el periodo inicial debe vigilarse
estrechamente y el rollback decidirse pronto.

## 10. Política mínima de backup y operación

- Dump lógico diario de roles, esquema y datos.
- Copia diaria incremental de objetos de Storage.
- Copia cifrada de `/etc/supabase` sin registrar secretos en Git.
- Una copia local para recuperación rápida y otra fuera del servidor.
- Retención sugerida: 7 diarias, 4 semanales y 6 mensuales.
- Verificación automática de integridad y alerta si falla una copia.
- Restauración mensual de ensayo durante los tres primeros meses; después trimestral.
- Actualización de Supabase primero en ensayo, con lectura de notas y backup previo.
- Monitorización de disco, RAM, contenedores, PostgreSQL, túnel, SMTP y caducidad OAuth.

Para reducir el riesgo físico del portátil se recomienda alimentación protegida/SAI, buena ventilación
y un segundo destino que no dependa de la misma vivienda.

## 11. Criterios de aceptación

La migración solo estará completada si:

- todos los recuentos de tablas relevantes coinciden;
- todos los objetos de ambos buckets están presentes y son descargables según su privacidad;
- PostGIS, RLS, funciones y triggers superan sus pruebas;
- magic link y Google OAuth funcionan desde Internet;
- ninguna clave secreta aparece en bundles, Git, logs o historial;
- PostgreSQL y Studio no son accesibles desde Internet;
- Lendin, MySQL y sus túneles no han sufrido interrupciones;
- reiniciar el servidor recupera automáticamente todos los servicios;
- existe una restauración completa demostrada desde backup externo;
- el rollback remoto sigue disponible durante el periodo acordado.

## 12. Referencias oficiales

- [Self-Hosting de Supabase](https://supabase.com/docs/guides/self-hosting)
- [Instalación oficial con Docker](https://supabase.com/docs/guides/self-hosting/docker)
- [Restaurar Supabase Platform en una instancia autoalojada](https://supabase.com/docs/guides/self-hosting/restore-from-platform)
- [Copiar objetos de Storage desde Platform](https://supabase.com/docs/guides/self-hosting/copy-from-platform-s3)
- [Backups de base de datos](https://supabase.com/docs/guides/platform/backups)
