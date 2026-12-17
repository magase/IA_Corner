# Manual de instalación y arranque

Este manual explica cómo dejar Corner funcionando en local para desarrollo, y cómo compilar y arrancar la API
en modo producción.

> Estado actual (fase 6 completada): API y app web en producción en https://ia-corner.simbad.net, con login de Google en web y nativo.

## 1. Requisitos previos

| Herramienta    | Versión                          | Para qué                              | Comprobar       |
| -------------- | -------------------------------- | ------------------------------------- | --------------- |
| Node.js        | **22 o superior** (ver `.nvmrc`) | API y tooling                         | `node -v`       |
| npm            | 10 o superior                    | Gestor de paquetes (workspaces)       | `npm -v`        |
| Docker Desktop | Reciente                         | MySQL local                           | `docker info`   |
| Git            | Cualquiera                       | Control de versiones y hooks de Husky | `git --version` |

Si usas `nvm`, ejecuta `nvm use` en la raíz del proyecto para seleccionar la versión correcta de Node.

> Si no quieres usar Docker, vale cualquier MySQL 8.x accesible. Basta con ajustar `DATABASE_URL`
> (ver el paso 3).

## 2. Instalar dependencias

En la raíz del repositorio:

```bash
npm install
```

Esto instala las dependencias de todos los workspaces (`apps/api` y `packages/shared`) y configura los hooks
de git (Husky):

- `pre-commit` ejecuta lint y Prettier sobre los archivos modificados;
- `commit-msg` valida el formato Conventional Commits.

## 3. Configurar las variables de entorno

```bash
cp apps/api/.env.example apps/api/.env
```

Edita `apps/api/.env`:

| Variable                                                        | Obligatoria     | Descripción                                                                                                                                               | Valor en local                                                 |
| --------------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `NODE_ENV`                                                      | No              | `development` · `test` · `production`                                                                                                                     | `development`                                                  |
| `PORT`                                                          | No              | Puerto de la API                                                                                                                                          | `3000`                                                         |
| `DATABASE_URL`                                                  | **Sí**          | Cadena de conexión a MySQL                                                                                                                                | `mysql://corner:corner_dev@127.0.0.1:3306/corner`              |
| `CORS_ORIGINS`                                                  | No              | Orígenes permitidos, separados por comas                                                                                                                  | `http://localhost:4200,capacitor://localhost,http://localhost` |
| `JWT_ACCESS_SECRET`                                             | **Sí**          | Secreto del token de acceso (mínimo 32 caracteres)                                                                                                        | Genéralo (ver abajo)                                           |
| `GOOGLE_CLIENT_ID`                                              | No              | Client IDs de OAuth de Google (web, iOS, Android) separados por comas. Vacío = login con Google desactivado                                               | Vacío                                                          |
| `COOKIE_SECURE`                                                 | No              | Marca la cookie de sesión como `Secure`. **Por defecto `true`**; pon `false` solo en desarrollo local por HTTP. Nunca `false` en producción               | `false`                                                        |
| `TRUST_PROXY_HOPS`                                              | No              | Número de proxies inversos propios delante de la API. La IP del cliente se toma contando desde la derecha de `X-Forwarded-For`. `0` = ignorar la cabecera | `0`                                                            |
| `STRIPE_SECRET_KEY`                                             | En producción   | Clave secreta de Stripe (`sk_live_…` / `sk_test_…`)                                                                                                       | Vacío = Stripe desactivado                                     |
| `STRIPE_WEBHOOK_SECRET`                                         | En producción   | Secreto del webhook de Stripe (`whsec_…`). Configurar la URL del webhook en Stripe como `https://<dominio>/api/v1/webhooks/stripe`                        | Vacío                                                          |
| `ANTHROPIC_API_KEY`                                             | Para IA premium | Clave de la API de Anthropic. Sin ella el adaptador Claude devuelve `503 AI_UNAVAILABLE`                                                                  | Vacío                                                          |
| `STRIPE_PRICE_ID`                                               | En producción   | ID del precio de la suscripción premium (`price_…`)                                                                                                       | Vacío                                                          |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | En producción   | Servidor de correo. Vacío = los correos se imprimen en la terminal (solo desarrollo)                                                                      | Vacío                                                          |
| `APP_URL`                                                       | No              | URL pública de la app (enlaces de los emails y retorno de Stripe). En producción debe ser `https://`                                                      | `http://localhost:4200`                                        |
| `STATIC_DIR`                                                    | No              | Carpeta de la build web que sirve la propia API, relativa a la raíz del repo. En producción: `apps/app/dist/app/browser`                                  | Vacío                                                          |

> En producción (`NODE_ENV=production`) la API **no arranca** si faltan `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` o las tres
> variables de Stripe, si `SMTP_FROM` conserva el valor de ejemplo, si `COOKIE_SECURE=false` o si `APP_URL` no usa HTTPS. Así se evita usar en producción los sustitutos de
> desarrollo (el mailer de consola escribiría tokens en los logs).

Para generar secretos seguros:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

La API valida estas variables al arrancar. Si falta alguna o no es válida, se detiene con un mensaje como
`Configuración inválida: JWT_ACCESS_SECRET: ...`.

> 🔒 `.env` está en `.gitignore`. Nunca subas secretos al repositorio.

Credenciales de MySQL en Docker: por defecto, el usuario `corner` con contraseña `corner_dev` y la base de datos
`corner`. Para cambiarlas, exporta `MYSQL_PASSWORD` y `MYSQL_ROOT_PASSWORD` antes de arrancar Docker, y
actualiza `DATABASE_URL` para que coincida.

## 4. Arrancar la base de datos

Abre Docker Desktop y, desde la raíz:

```bash
npm run db:up
```

Esto levanta el contenedor `corner-mysql` (MySQL 8.4) en el puerto `3306`, con un volumen persistente
`corner-mysql`. Para comprobar que está listo:

```bash
docker ps --filter name=corner-mysql
docker logs corner-mysql 2>&1 | grep "ready for connections"
```

## 5. Crear el esquema (migraciones)

`prisma migrate dev` crea una base de datos temporal ("shadow") para calcular los cambios, así que el usuario
`corner` necesita permisos para crear bases de datos. **Solo la primera vez y solo en local:**

```bash
docker exec corner-mysql mysql -uroot -proot_dev \
  -e "GRANT CREATE, ALTER, DROP, REFERENCES, INDEX ON *.* TO 'corner'@'%'; FLUSH PRIVILEGES;"
```

> En producción no se da este permiso: allí se usa `prisma migrate deploy` (ver el paso 8).

Después, aplica las migraciones:

```bash
npm run prisma:migrate -w @corner/api
```

Y carga el catálogo: 5 deportes de striking, 4 de grappling (desactivados), 11 tipos de material, unos 60 ejercicios, 50 drills y la wiki:

```bash
npm run prisma:seed -w @corner/api
```

El seed es idempotente: puedes ejecutarlo varias veces sin duplicar datos.

La primera vez, Prisma pide un nombre para la migración (por ejemplo `init`). Después:

1. crea las tablas en MySQL;
2. guarda la migración en `apps/api/prisma/migrations/` (súbela al repositorio);
3. genera el cliente de Prisma.

Para explorar los datos de forma visual:

```bash
cd apps/api && npx prisma studio
```

## 6. Arrancar la API en desarrollo

```bash
npm run dev -w @corner/api
```

La API se recarga automáticamente cada vez que cambia un archivo. Comprueba que responde:

```bash
curl -i http://localhost:3000/api/v1/health
```

| Respuesta                                     | Significado                                                         |
| --------------------------------------------- | ------------------------------------------------------------------- |
| `200 {"status":"ok","database":"up"}`         | Todo correcto                                                       |
| `503 {"status":"degraded","database":"down"}` | La API funciona, pero no conecta con MySQL (repasa los pasos 4 y 5) |

## 6 bis. Arrancar la app (web)

Con la API en marcha (paso 6), en otra terminal:

```bash
npm start -w @corner/app
```

Abre **http://localhost:4200**. El servidor de desarrollo de Angular redirige `/api` a `http://localhost:3000`
(`apps/app/proxy.conf.json`), así que la app y la API comparten origen y la cookie de sesión funciona sin CORS.

Login con Google: pon el client ID web en `apps/app/src/environments/environment.ts` (`googleClientId`) y el mismo
valor en `GOOGLE_CLIENT_ID` de `apps/api/.env`. Si está vacío, el botón de Google no aparece.

### Móvil (Capacitor)

El proyecto de Android ya está en el repositorio (`apps/app/android`); no hace falta `npx cap add android`.

```bash
cd apps/app
npx cap add ios          # requiere macOS con Xcode
npm run cap:sync         # compila la web y la copia a los proyectos nativos
npx cap open android     # Android Studio
npx cap open ios
```

Android necesita **JDK 21** (Gradle no admite JDK 25): Android Studio trae el suyo; por terminal,
exporta `JAVA_HOME` a un JDK 21 antes de `./gradlew assembleDebug`.

En el móvil la app no tiene el proxy de desarrollo: llama a la API en `nativeApiOrigin`
(`apps/app/src/environments/environment.ts`, hoy `https://ia-corner.simbad.net`). `CORS_ORIGINS` de producción debe
incluir `capacitor://localhost` (iOS) y `https://localhost` (Android).

**Login con Google en móvil.** Google Identity Services no funciona dentro del WebView, así que en iOS y Android se
usa el SDK nativo con `@capgo/capacitor-social-login`. En Google Cloud Console → Credenciales crea:

1. un client ID **Web** (ya lo usa la web): va en `googleClientId`, y Android lo usa como _server client ID_;
2. un client ID **Android** con el paquete `app.corner.training` y la huella SHA-1 del certificado de firma
   (`cd android && ./gradlew signingReport`). No se pone en el código, Google lo asocia por paquete y firma;
3. un client ID **iOS** con el bundle ID `app.corner.training`: va en `googleIosClientId`. En Xcode, añade su
   _reversed client ID_ (`com.googleusercontent.apps.…`) como URL Scheme en `Info.plist`.

En la API, `GOOGLE_CLIENT_ID` debe llevar el client ID web y el de iOS separados por comas: son los `aud` que
aceptará. Si un client ID está vacío, el botón de Google se oculta en esa plataforma.

## 7. Verificar la calidad

Antes de hacer commit, o para comprobar la instalación:

```bash
npm test             # tests unitarios y e2e
npm run lint         # ESLint (incluidas las reglas de capas)
npm run typecheck    # TypeScript
npm run format:check # Prettier
```

Son las mismas comprobaciones que ejecuta el CI (`.github/workflows/ci.yml`) en cada push y pull request.
Los tests no necesitan MySQL: los casos de uso se prueban con dobles de los puertos.

## 8. Compilar y arrancar en producción

```bash
npm run build                      # compila packages/shared y apps/api
npm run start -w @corner/api       # ejecuta apps/api/dist/main.js con apps/api/.env
```

En producción:

- `NODE_ENV=production`;
- secretos robustos y distintos de los de desarrollo;
- `CORS_ORIGINS` solo con los dominios reales;
- servir la API detrás de un proxy inverso con HTTPS (Nginx, Caddy…). La API envía la cabecera HSTS;
- aplicar migraciones sin generar otras nuevas: `cd apps/api && npx prisma migrate deploy`, y después el seed;
- si la API está detrás de un proxy inverso, definir `TRUST_PROXY_HOPS` con el número de proxies (normalmente `1`) para que el rate limit use la IP real del cliente. No lo actives sin proxy: cualquiera podría falsear su IP;
- gestionar el proceso con un supervisor (por ejemplo `pm2` o systemd). La API se cierra limpiamente al
  recibir `SIGTERM` o `SIGINT`.

## 8 bis. Despliegue en Hostinger (hosting web Business)

Corner corre como **una sola app Node.js**: la API sirve también la build web de Angular (`STATIC_DIR`), así que
la app y la API comparten origen y la cookie de sesión funciona sin CORS. Producción: **https://ia-corner.simbad.net**.

**Ajustes de build** (hPanel → Sitios web → ia-corner.simbad.net → Node.js):

| Ajuste               | Valor                                                             |
| -------------------- | ----------------------------------------------------------------- |
| Origen               | GitHub `magase/IA_Corner`, rama `main` (auto-deploy en cada push) |
| Versión de Node      | 22                                                                |
| Tipo de app          | Express                                                           |
| Directorio raíz      | `.`                                                               |
| Script de build      | `build:prod`                                                      |
| Directorio de salida | (vacío)                                                           |
| Fichero de entrada   | `apps/api/dist/main.js`                                           |

`build:prod` genera el cliente de Prisma, compila `shared`, la API y la app, aplica las migraciones
(`prisma migrate deploy`) y ejecuta el seed, que es idempotente. `.npmrc` incluye las devDependencies aunque
`NODE_ENV=production`, porque el build las necesita.

**Base de datos:** MySQL creada en hPanel. Desde la app se conecta a `127.0.0.1:3306`. El host `srvNNN.hstgr.io`
solo sirve para conexiones remotas.

**Variables de entorno** (hPanel → Node.js → Variables de entorno):

| Variable                                                        | Valor                                                                  |
| --------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `NODE_ENV`                                                      | `production`                                                           |
| `DATABASE_URL`                                                  | `mysql://<usuario>:<contraseña>@127.0.0.1:3306/<base>`                 |
| `JWT_ACCESS_SECRET`                                             | aleatorio, 48 bytes o más                                              |
| `APP_URL`                                                       | `https://ia-corner.simbad.net`                                         |
| `CORS_ORIGINS`                                                  | `https://ia-corner.simbad.net,capacitor://localhost,https://localhost` |
| `STATIC_DIR`                                                    | `apps/app/dist/app/browser`                                            |
| `TRUST_PROXY_HOPS`                                              | `1` (Hostinger pone un proxy delante)                                  |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID` | de Stripe                                                              |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | buzón de correo (p. ej. Hostinger Mail: `smtp.hostinger.com`, `465`)   |
| `ANTHROPIC_API_KEY`                                             | opcional (planes con IA)                                               |
| `GOOGLE_CLIENT_ID`                                              | client IDs web e iOS, separados por comas                              |

> ⚠️ Desde la API de Hostinger, cambiar variables **reemplaza el conjunto completo**. Edítalas desde hPanel una a una.

**Correo:** `SMTP_USER` es la dirección completa del buzón y `SMTP_FROM` debe usar esa misma dirección
(p. ej. `Corner <noreply@simbad.net>`). El dominio del remitente necesita MX, SPF, DKIM y DMARC de Hostinger
Mail; `simbad.net` ya los tiene. Un buzón en `ia-corner.simbad.net` necesitaría sus propios registros.

**Stripe:** configura el webhook en `https://ia-corner.simbad.net/api/v1/webhooks/stripe` con los eventos
`checkout.session.completed`, `customer.subscription.updated` y `customer.subscription.deleted`.

**Comprobación:** `curl https://ia-corner.simbad.net/api/v1/health` debe responder `{"status":"ok","database":"up"}`.
Si la app no arranca, el log del build y del proceso en hPanel muestra el motivo, normalmente
`Configuración inválida: ...` por una variable que falta.

## 9. Parar y limpiar

```bash
# Detener la API: Ctrl+C
npm run db:down                    # para MySQL (los datos se conservan)
docker volume rm ia_corner_corner-mysql # ⚠️ borra todos los datos locales
```

## 10. Solución de problemas

| Problema                                            | Causa probable                                                                                                                         | Solución                                                               |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `Configuración inválida: ...`                       | Falta una variable o no es válida en `apps/api/.env`                                                                                   | Revisa el paso 3. Los secretos JWT necesitan 32 caracteres o más       |
| `Cannot connect to the Docker daemon`               | Docker no está arrancado                                                                                                               | Abre Docker Desktop y repite `npm run db:up`                           |
| `Health` devuelve `503`                             | MySQL no está listo o `DATABASE_URL` es incorrecta                                                                                     | Mira `docker logs corner-mysql` y la cadena de conexión                |
| `port 3306 is already allocated`                    | Ya hay otro MySQL local en ese puerto                                                                                                  | Páralo, o cambia el puerto en `docker-compose.yml` y en `DATABASE_URL` |
| `EADDRINUSE :3000`                                  | El puerto 3000 está ocupado                                                                                                            | Cambia `PORT` en `.env` o libera el puerto                             |
| `Cannot resolve environment variable: DATABASE_URL` | Falta `apps/api/.env`, que lee `prisma.config.ts`                                                                                      | Repite el paso 3                                                       |
| `@prisma/client did not initialize yet`             | No se ha generado el cliente                                                                                                           | `npm run prisma:generate -w @corner/api`                               |
| `403 CLIENT_HEADER_REQUIRED`                        | Llamada a `/auth/refresh` o `/auth/logout` sin cabecera anti-CSRF                                                                      | Envía `X-Corner-Client: 1`                                             |
| `403 CORS_FORBIDDEN`                                | Petición desde un origen que no está en la lista                                                                                       | Añádelo a `CORS_ORIGINS`                                               |
| `429 TOO_MANY_REQUESTS`                             | Superado un límite: 300 peticiones/min por IP; 10 intentos/15 min en login, registro, Google y borrado de cuenta; 60/15 min en refresh | Espera los segundos que indica la cabecera `Retry-After`               |
| El commit se rechaza                                | El mensaje no sigue Conventional Commits                                                                                               | Usa el formato `feat(scope): descripción`                              |
