# Llevar Guerrilla Gardens a otra ciudad

Esta guía resume qué debes adaptar para reutilizar el proyecto en otro municipio. No basta con
cambiar el nombre visible: el perímetro permitido se valida también en PostGIS y varias reglas de
negocio están ligadas actualmente a Madrid.

## 1. Crea tu copia

Haz un fork en GitHub o clona el repositorio y cambia el remoto:

```bash
git clone https://github.com/madggardens/madggardens.git gardens-my-city
cd gardens-my-city
git remote rename origin upstream
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
npm ci
```

Conserva el aviso de licencia y publica el código de tus cambios conforme a la
[GPL-3.0](LICENSE).

## 2. Define la ciudad y su perímetro

Necesitas una fuente oficial que publique el límite municipal como GeoJSON o TopoJSON. Comprueba
su licencia de reutilización y guarda siempre:

- URL de la fuente y del conjunto de datos;
- fecha de consulta;
- licencia;
- checksum SHA-256 del archivo original y del GeoJSON normalizado.

Adapta `scripts/import-service-area.ts`: URL, formato de entrada, validaciones geométricas, límites
aproximados, slug, nombre, licencia y zona horaria. El script de Madrid contiene comprobaciones
deliberadamente estrictas; no las elimines sin sustituirlas por controles equivalentes para tu
fuente.

Renombra los archivos de `data/` y actualiza `data/service-area-source.json`. No reutilices el
perímetro de Madrid como aproximación.

## 3. Cambia las reglas espaciales

Antes de ejecutar las migraciones por primera vez, busca todas las referencias específicas:

```bash
rg -n "Madrid|madrid-municipio|Europe/Madrid|initialMadrid|WithinMadrid" src server shared supabase scripts data
```

Debes revisar, como mínimo:

- el slug del área de servicio en todas las migraciones SQL;
- los mensajes de validación del servidor;
- el bounding box rápido del cliente en `src/features/gardens/location-validation.ts`;
- los límites iniciales del mapa en `src/features/map/map-config.ts`;
- la zona horaria usada para fechas y meteorología;
- los tests SQL, unitarios y E2E.

La comprobación del navegador es solo una ayuda visual. La validación autoritativa debe seguir en
la base de datos mediante PostGIS. Decide también si los 25 metros mínimos entre jardines son
adecuados para tu ciudad.

Si ya has desplegado una base de datos, no edites migraciones aplicadas: crea una migración nueva
que actualice el área y vuelva a definir las funciones afectadas.

## 4. Adapta marca y contenido

Actualiza los textos visibles con una búsqueda global de `Madrid` y revisa:

- nombre, subtítulo y descripción del proyecto;
- logotipos e ilustraciones de `public/` y sus licencias;
- página “Qué es”, footer y páginas legales;
- metadatos de `index.html`;
- enlaces a GitHub, sugerencias y financiación;
- responsable, contacto, política de privacidad y condiciones locales.

No copies los datos de contacto ni los textos legales sin comprobar que describen realmente a tu
proyecto y a los proveedores que utilizas.

## 5. Configura los servicios

1. Crea un proyecto de Supabase y configura Auth, Storage y SMTP.
2. Crea las credenciales del proveedor de mapas y restringe la clave pública por dominio.
3. Configura Upstash Redis para que los límites de petición funcionen entre varias instancias.
4. Copia `.env.example`, usa secretos distintos por entorno y ejecuta:

   ```bash
   npm run check:deploy-env -- --env-file=.env.production.local
   ```

5. Registra en Supabase las URL exactas de redirección de desarrollo, pruebas y producción.
6. Si activas Google Analytics, mantén el consentimiento previo y actualiza la política de
   privacidad.

Las variables `SUPABASE_SECRET_KEY`, `CURSOR_SIGNING_SECRET`, `CRON_SECRET`,
`MONITORING_SECRET` y el token de Upstash son exclusivamente de servidor.

## 6. Reconstruye y valida

En una instalación local nueva:

```bash
npm run supabase:start
npm run db:setup
npm run typecheck
npm run lint
npm run format:check
npm run check:openapi
npm run test:run
npm run db:test
npm run build
```

Comprueba manualmente que un punto interior se acepta, uno exterior se rechaza, las fotografías no
son públicas antes de moderarse y los roles de usuario y administrador no se pueden intercambiar.
Después sigue la [guía de despliegue](docs/deployment.md) y ejecuta la verificación contra el entorno
publicado.

El proyecto no incluye despliegue automático. El fork debe documentar su propio servidor, dominio,
servicio de proceso, proxy o túnel, copias de seguridad y procedimiento de rollback.

## 7. Mantén tu fork

Trae periódicamente los cambios del proyecto original y resuelve con cuidado cualquier conflicto
en migraciones o reglas espaciales:

```bash
git fetch upstream
git merge upstream/main
```

Documenta en tu propio README la fuente geográfica, la ciudad cubierta, cómo colaborar y quién
opera el servicio. Eso hará que la siguiente persona pueda auditar y mantener tu instancia.
