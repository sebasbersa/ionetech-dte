# Arquitectura Final y Especificación de API — Ionetech DTE

## 1. Arquitectura de Capas y Principios SOLID

El proyecto sigue una arquitectura en capas sobre Next.js 15 App Router, separando vistas (`src/app/`), controladores HTTP (`src/app/api/`), reglas de negocio puras (`src/domain/`), utilidades de sesión/seguridad (`src/lib/`), integración externa (`src/services/`) y persistencia (`prisma/`).

| Principio | Aplicación en el código |
| :--- | :--- |
| **S — Single Responsibility** | Módulos enfocados en `src/domain/`: `rut.ts` (Módulo 11), `auth.ts` (RBAC y contraseñas), `caf.ts` (parseo XML y salud de folios), `cliente.ts` (límites y correo), `date.ts` (fechas calendario UTC), `dte.ts` (cálculo tributario y payload SII) e `historial.ts` (filtros y clonación). |
| **O — Open / Closed** | `DteCalculator` (`src/domain/dte.ts`) usa una tabla declarativa `TAX_RATES` para los tipos `33`, `34`, `39`, `56` y `61`, sin alterar la lógica base de cálculo. |
| **L — Liskov Substitution** | `HttpIonetaxClient` y `MockIonetaxClient` (`src/services/ionetax-client.ts`) implementan `IIonetaxClient` y pueden alternarse vía variable de entorno sin modificar los handlers. |
| **I — Interface Segregation** | Contratos específicos por caso de uso (`DteReceptorInput`, `DteReferenciaInput`, `DteItemInput`, `HistorialQueryParams`, `CertificadoApiItem`). |
| **D — Dependency Inversion** | Los Route Handlers consumen la fábrica `getIonetaxClient()` sobre la interfaz `IIonetaxClient`, desacoplando la lógica transaccional del transporte HTTP. |

---

## 2. Modelo de Datos (3FN — `prisma/schema.prisma`, 6 tablas)

- `empresas`: datos tributarios del emisor (`rut` único, `razon_social`, `giro`, `direccion`, `comuna`, `ciudad`, `acteco`).
- `usuarios`: cuentas (`email` único, `password_hash` bcrypt, `rol` `ADMIN`/`EMISOR`, `activo`, `token_version` para revocar sesiones previas al cambiar contraseña).
- `archivos_caf`: lotes CAF XML cargados (`tipo_dte`, `folio_desde`, `folio_hasta`, `folio_actual`, `fecha_autorizacion`, `fecha_vencimiento`, `estado`, `sincronizado_api`). El contenido XML (`<RSASK>`) no se expone en las respuestas JSON del API.
- `clientes_receptores`: receptores únicos por `(empresa_id, rut)` con validación de largos `VarChar` y correo.
- `documentos_tributarios`: cabecera de cada DTE (`tipo_dte`, `folio`, `fecha_emision`, totales, `estado_sii`, `track_id`, `api_dte_id`, `es_prueba`) y referencias tributarias SII (`tipo_doc_ref`, `folio_ref`, `fecha_ref`, `cod_ref`, `razon_ref`).
- `detalles_documento`: líneas de detalle asociadas en cascada a `documentos_tributarios`.

> **Certificados digitales:** no se almacenan en PostgreSQL. El módulo `/certificados` y el Resumen consultan, cargan y eliminan el certificado directamente en **IoneTax API** sin persistir el `.pfx`/`.p12` ni su contraseña en este portal.

---

## 3. Endpoints REST Internos

Todas las rutas privadas exigen cookie JWT `ionetech_session` válida (`401` si falta o si cambió `tokenVersion`/`activo`) y filtran por `session.empresaId`. Todas las respuestas `/api/*` envían `Cache-Control: no-store`.

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Público | Autentica credenciales, emite cookie JWT `HttpOnly` (60 min) y aplica rate limiting (5 intentos/15 min). |
| `POST` | `/api/auth/logout` | Autenticado | Elimina la cookie de sesión. |
| `GET / PUT` | `/api/empresa` | `ADMIN` | Consulta y actualiza datos tributarios del emisor validando RUT Módulo 11. |
| `GET / POST` | `/api/caf` | `ADMIN` | Lista lotes CAF (sin `xmlContenido`) o valida/carga un nuevo CAF XML sincronizado con IoneTax. |
| `GET` | `/api/dtes` | `ADMIN`/`EMISOR` | Consulta historial con filtros (`tipoDte`, `folio`, `desde`, `hasta`, `estado`, `q`). |
| `POST` | `/api/dtes/emitir` | `ADMIN`/`EMISOR` | Emite DTE (`33`, `34`, `39`, `56`, `61`) validando dominio y bloqueando el CAF con `FOR UPDATE`. |
| `GET` | `/api/dtes/[id]` | `ADMIN`/`EMISOR` | Obtiene detalle completo del documento para visor y duplicación. |
| `GET` | `/api/dtes/[id]/pdf` | `ADMIN`/`EMISOR` | Proxy PDF oficial desde IoneTax (`?formato=carta` o `termico`, verificando cabecera `%PDF-`). |
| `POST` | `/api/dtes/previsualizar-pdf` | `ADMIN`/`EMISOR` | Solicita previsualización PDF a IoneTax sin consumir folio. |
| `GET` | `/api/dtes/[id]/xml` | `ADMIN`/`EMISOR` | Endpoint interno de consulta XML SII (no expuesto en la UI). |
| `GET / POST` | `/api/clientes` | `ADMIN`/`EMISOR` | Lista (búsqueda con o sin puntos en RUT) y crea clientes receptores. |
| `PATCH / DELETE` | `/api/clientes/[id]` | `ADMIN`/`EMISOR` | Edita validando largos/correo o elimina cliente si no tiene DTEs asociados. |
| `GET / POST` | `/api/certificados` | `ADMIN` | Proxy hacia IoneTax API para consultar y subir certificados `.pfx`/`.p12` en tránsito. |
| `DELETE` | `/api/certificados/[id]` | `ADMIN` | Elimina el certificado digital en IoneTax API. |
| `GET / POST` | `/api/usuarios` | `ADMIN` | Lista y crea cuentas (`ADMIN`/`EMISOR`). |
| `PATCH` | `/api/usuarios/[id]` | `ADMIN` | Edita nombre, rol, contraseña (incrementando `tokenVersion`) o habilita/deshabilita (protege último `ADMIN`). |
| `POST` | `/api/perfil/password` | `ADMIN`/`EMISOR` | Permite cambiar la contraseña propia y revoca tokens anteriores. |

---

## 4. Integración Externa — IoneTax API v1.2.0

- **Cargar CAF:** `POST {IONETAX_API_URL}/api/v1/timbrajes/cargar` (`x-api-key`, `{ rutEmpresa, cafXml }`).
- **Emitir DTE:** `POST {IONETAX_API_URL}/api/v1/dtes/emitir` (`totales`, `detalles`, `receptor` y `referencias[]`).
- **PDF oficial y previsualización:** `GET /api/v1/dtes/:id/pdf?formato=carta|termico` y `POST /api/v1/dtes/previsualizar-pdf?formato=carta|termico`.
- **Certificados digitales:** `GET /api/v1/certificados/empresa/:rutEmpresa`, `POST /api/v1/certificados/cargar` y `DELETE /api/v1/certificados/:certId`.
