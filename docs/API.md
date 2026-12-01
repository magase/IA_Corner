# Corner — Referencia de la API

Base URL: `https://<dominio>/api/v1` (local: `http://localhost:3000/api/v1`)

## Autenticación

Las rutas autenticadas requieren la cabecera:

```
Authorization: Bearer <accessToken>
```

El `accessToken` es un JWT de 15 minutos que devuelven `/auth/register`, `/auth/login` y `/auth/google`.
El refresh token (30 días) viaja en la cookie `corner_rt` (httpOnly, SameSite=Strict, Path=/api/v1/auth).

## Auth y sesión

| Método | Ruta                    | Auth                          | Descripción                                                                                               |
| ------ | ----------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------- |
| `POST` | `/auth/register`        | —                             | Alta con email y contraseña. Body: `{ email, password, displayName, birthDate (≥18), acceptTerms: true }` |
| `POST` | `/auth/login`           | —                             | Login. Body: `{ email, password }`                                                                        |
| `POST` | `/auth/google`          | —                             | Login o alta con ID token de Google. Body: `{ idToken, [birthDate, acceptTerms] }`                        |
| `POST` | `/auth/refresh`         | Cookie + `X-Corner-Client: 1` | Renueva la sesión (rota el refresh token)                                                                 |
| `POST` | `/auth/logout`          | Cookie + `X-Corner-Client: 1` | Cierra la sesión actual                                                                                   |
| `POST` | `/auth/verify-email`    | —                             | Verifica el email. Body: `{ token }`                                                                      |
| `POST` | `/auth/forgot-password` | —                             | Envía correo de recuperación. Body: `{ email }`                                                           |
| `POST` | `/auth/reset-password`  | —                             | Establece nueva contraseña. Body: `{ token, newPassword }`                                                |

**Respuesta de registro/login:** `{ accessToken, user: { id, email, displayName, tier } }`

## Usuario y perfil

| Método   | Ruta                  | Descripción                                                                                                                                           |
| -------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/me`                 | Usuario actual con plan, features y límites                                                                                                           |
| `PUT`    | `/me/consents/health` | Da o retira consentimiento de datos de salud. Body: `{ accepted: boolean }`. Retirar borra el perfil.                                                 |
| `GET`    | `/me/profile`         | Perfil del atleta (requiere consentimiento)                                                                                                           |
| `PUT`    | `/me/profile`         | Actualiza el perfil. Body: `{ sex, heightCm, weightKg, level, goal, activityLevel, daysPerWeek, sessionMinutes, sports, equipment, [injuriesNotes] }` |
| `GET`    | `/me/export`          | Exporta todos los datos en JSON (RGPD)                                                                                                                |
| `DELETE` | `/me`                 | Borra la cuenta. Body: `{ password }` o `{ googleIdToken }` si la cuenta es solo de Google                                                            |

## Catálogo (público, cacheable 5 min)

Responden en el idioma de `?lang=es|en` o `Accept-Language`; fallback al español.

| Método | Ruta               | Descripción                                                                                                           |
| ------ | ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/health`          | Estado: `{ status: 'ok'                                                                                               | 'degraded', database: 'up' | 'down' }` |
| `GET`  | `/sports`          | Deportes activos (striking)                                                                                           |
| `GET`  | `/equipment`       | Tipos de material                                                                                                     |
| `GET`  | `/exercises`       | Ejercicios y drills. Filtros: `category`, `difficulty`, `sport`, `equipment` (CSV), `q`, `page`, `pageSize` (máx. 50) |
| `GET`  | `/exercises/:slug` | Ficha completa: pasos, errores comunes, consejos, músculos y valores recomendados                                     |
| `GET`  | `/wiki`            | Artículos de la wiki. Filtros: `category`, `q`                                                                        |
| `GET`  | `/wiki/:slug`      | Artículo. Suplementos incluyen evidencia y estado WADA. Lleva `requiresHealthDisclaimer: true` si aplica.             |

## Planes de entrenamiento

| Método | Ruta                 | Descripción                                                                                                                                                                |
| ------ | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST` | `/me/plans/training` | Genera plan. `{ mode: 'TEMPLATE' }` → gratis. `{ mode: 'AI', request: string, consentToAiProcessing: true }` → premium (402 sin él). Límite IA: 5 planes/24 h por usuario. |
| `GET`  | `/me/plans/training` | Obtiene el plan activo                                                                                                                                                     |

## Plan nutricional

| Método | Ruta                  | Descripción                                                                                                |
| ------ | --------------------- | ---------------------------------------------------------------------------------------------------------- |
| `POST` | `/me/plans/nutrition` | `{ kind: 'GENERAL' }` gratis; `{ kind: 'CALCULATED' }` premium (calorías y macros Mifflin-St Jeor) → `402` |
| `GET`  | `/me/plans/nutrition` | Obtiene el plan nutricional activo                                                                         |

## Registro de entrenamientos

| Método   | Ruta               | Descripción                                                                  |
| -------- | ------------------ | ---------------------------------------------------------------------------- |
| `POST`   | `/me/workouts`     | Registra un entrenamiento. Plan gratuito: máx. 10 → `402 WORKOUT_LOG_LIMIT`. |
| `GET`    | `/me/workouts`     | Historial paginado. Respuesta: `{ items, total, limit }`                     |
| `GET`    | `/me/workouts/:id` | Detalle de un registro                                                       |
| `DELETE` | `/me/workouts/:id` | Borra un registro                                                            |
| `DELETE` | `/me/workouts`     | Borra todo el historial                                                      |

## Billing (autenticado)

Rate limit propio: 10 peticiones cada 15 min por usuario en checkout y portal.

| Método | Ruta                | Descripción                                                                                                 |
| ------ | ------------------- | ----------------------------------------------------------------------------------------------------------- |
| `POST` | `/billing/checkout` | Crea sesión de pago de Stripe. Devuelve `{ url }`                                                           |
| `POST` | `/billing/portal`   | Crea enlace al portal de Stripe. Devuelve `{ url }`                                                         |
| `POST` | `/webhooks/stripe`  | Recibe eventos de Stripe. Sin auth; firma verificada con `Stripe-Signature`. `400` si la firma es inválida. |

Configurar en Stripe la URL del webhook como `https://<dominio>/api/v1/webhooks/stripe`.

## Errores

Formato: `{ error: string, reason?: string, message: string, details?: object }`

| HTTP  | Significado             | Razones frecuentes                                                                                                                       |
| ----- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `400` | Validación              | `UNDERAGE`, `WEAK_PASSWORD`, `INVALID_EMAIL_TOKEN`, `EMAIL_TOKEN_USED`, `EMAIL_TOKEN_EXPIRED`, `RESET_TOKEN_USED`, `AI_CONSENT_REQUIRED` |
| `401` | No autenticado          | `INVALID_CREDENTIALS`, `REFRESH_TOKEN_REUSED`, `REFRESH_TOKEN_ROTATED`                                                                   |
| `402` | Requiere premium        | `PREMIUM_REQUIRED`, `WORKOUT_LOG_LIMIT`                                                                                                  |
| `403` | Prohibido               | `CORS_FORBIDDEN`, `CLIENT_HEADER_REQUIRED`                                                                                               |
| `404` | No encontrado           | `PROFILE_NOT_FOUND`, `PLAN_NOT_FOUND`, `USER_NOT_FOUND`                                                                                  |
| `409` | Conflicto               | `EMAIL_TAKEN`, `HEALTH_CONSENT_REQUIRED`, `EMAIL_ALREADY_VERIFIED`                                                                       |
| `413` | Body demasiado grande   | —                                                                                                                                        |
| `415` | Content-Type no es JSON | —                                                                                                                                        |
| `429` | Demasiadas peticiones   | Cabecera `Retry-After` con los segundos de espera                                                                                        |
| `503` | Servicio no disponible  | `AI_UNAVAILABLE`, `AI_INVALID_RESPONSE`                                                                                                  |

## Rate limits

| Ámbito                                       | Límite                      |
| -------------------------------------------- | --------------------------- |
| Global                                       | 300 req/min por IP          |
| `register`, `login`, `google`, borrar cuenta | 10 intentos / 15 min por IP |
| `refresh`                                    | 60 intentos / 15 min por IP |
| Checkout y portal                            | 10 req / 15 min por usuario |
| Planes con IA                                | 5 planes / 24 h por usuario |
