# Arquitectura Final y Especificación de API — Ionetech DTE

## 1. Arquitectura de Capas y Relación con el Código

El sistema sigue una **Arquitectura en Capas Desacoplada** sobre Next.js 15 App Router, separando estrictamente la presentación (UI), los controladores HTTP (API Routes), las reglas de negocio puras (`src/domain/`), los adaptadores de integración externa (`src/services/`) y la persistencia (`prisma/`).

### Aplicación de Principios SOLID

| Principio | Implementación Concreta en el Código |
| :--- | :--- |
| **S — Single Responsibility** | Cada módulo de `src/domain/` tiene una única responsabilidad: `rut.ts` (validación Módulo 11), `auth.ts` (RBAC), `caf.ts` (parseo XML y salud de folios), `dte.ts` (cálculo tributario y payload SII) e `historial.ts` (filtros, clonación y serialización XML). |
| **O — Open / Closed** | `DteCalculator` (`src/domain/dte.ts`) utiliza la tabla declarativa `TAX_RATES` por tipo de DTE (`33`, `34`, `39`, `56`, `61`), permitiendo incorporar nuevos tipos documentales sin modificar la lógica de cálculo base. |
| **L — Liskov Substitution** | `HttpIonetaxClient` y `MockIonetaxClient` (`src/services/ionetax-client.ts`) implementan la interfaz `IIonetaxClient` y son intercambiables sin alterar la transacción de emisión en `/api/dtes/emitir`. |
| **I — Interface Segregation** | Contratos específicos por dominio (`DteReceptorInput`, `DteReferenciaInput`, `DteItemInput`, `HistorialQueryParams`, `DteXmlInput`), evitando interfaces monolíticas. |
| **D — Dependency Inversion** | Los Route Handlers dependen de la abstracción `IIonetaxClient` provista por la fábrica `getIonetaxClient()`, desacoplando la lógica transaccional del transporte HTTP o mock. |

---

## 2. Modelo de Datos (3FN — `prisma/schema.prisma`)

Entidades principales:
- `Empresa`: datos tributarios del emisor (`rut` único, `razonSocial`, `giro`, `direccion`, `comuna`, `ciudad`, `acteco`).
- `Usuario`: credenciales (`email` único, `passwordHash` bcrypt) y `rol` (`ADMIN` | `EMISOR`), vinculado a `Empresa`.
- `ArchivoCaf`: lotes CAF XML cargados (`tipoDte`, `folioDesde`, `folioHasta`, `folioActual`, `fechaVencimiento`, `estado`: `ACTIVO` | `AGOTADO` | `VENCIDO`).
- `CertificadoDigital`: control de vigencia de firma electrónica para alertas preventivas (`RF_08`).
- `ClienteReceptor`: receptores normalizados por `(empresaId, rut)`.
- `DocumentoTributario`: cabecera del DTE emitido (`tipoDte`, `folio`, `fechaEmision`, totales `mntNeto`/`mntExe`/`iva`/`mntTotal`, `estadoSii`, `trackId`, `apiDteId`, `esPrueba`) y campos de referencia SII para Notas de Crédito/Débito (`tipoDocRef`, `folioRef`, `fechaRef`, `codRef`, `razonRef`).
- `DetalleDocumento`: líneas de detalle asociadas en cascada a `DocumentoTributario`.

---

## 3. Especificación de Endpoints REST Internos

Todos los endpoints privados exigen cookie JWT `ionetech_session` válida (`401` si falta) y filtran estrictamente por `session.empresaId`.

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Público | Autentica credenciales y emite cookie JWT `HttpOnly` (60 min). |
| `POST` | `/api/auth/logout` | Autenticado | Elimina la cookie de sesión. |
| `GET` | `/api/empresa` | `ADMIN` | Obtiene datos tributarios de la empresa emisora. |
| `PUT` | `/api/empresa` | `ADMIN` | Actualiza datos tributarios validando RUT Módulo 11. |
| `GET` | `/api/caf` | `ADMIN` | Lista lotes CAF y su estado de salud (`CafPolicy`). |
| `POST` | `/api/caf` | `ADMIN` | Parsea CAF XML SII, valida RUT/fechas y sincroniza con IoneTax. |
| `GET` | `/api/dtes` | `ADMIN`/`EMISOR` | Consulta historial con filtros (`tipoDte`, `folio`, `desde`, `hasta`, `estado`, `q`). |
| `POST` | `/api/dtes/emitir` | `ADMIN`/`EMISOR` | Emite DTE (`33`, `34`, `39`, `56`, `61`) con bloqueo transaccional `FOR UPDATE` sobre CAF. |
| `GET` | `/api/dtes/[id]` | `ADMIN`/`EMISOR` | Obtiene detalle completo de un DTE para visor/duplicación. |
| `GET` | `/api/dtes/[id]/xml` | `ADMIN`/`EMISOR` | Descarga XML oficial firmado desde IoneTax (o respaldo local en modo mock). |
| `GET` | `/api/dtes/[id]/pdf` | `ADMIN`/`EMISOR` | Proxy PDF oficial desde IoneTax (`?formato=carta` o `termico`, con verificación `%PDF-`). |
| `POST` | `/api/dtes/previsualizar-pdf` | `ADMIN`/`EMISOR` | Genera borrador PDF sin consumir folio vía IoneTax API. |
| `GET / POST` | `/api/clientes` | `ADMIN`/`EMISOR` | Lista y crea clientes receptores con validación Módulo 11 y longitudes. |
| `PATCH / DELETE` | `/api/clientes/[id]` | `ADMIN`/`EMISOR` | Edita o elimina cliente (impide borrar si tiene DTEs asociados). |
| `GET / POST` | `/api/certificados` | `ADMIN` | Proxy a IoneTax para listar y subir certificados `.pfx`/`.p12` (Base64 sin almacenamiento local). |
| `DELETE` | `/api/certificados/[id]` | `ADMIN` | Elimina un certificado digital en IoneTax API. |
| `GET / POST` | `/api/usuarios` | `ADMIN` | Lista y crea usuarios de la empresa (`ADMIN`/`EMISOR`). |
| `PATCH` | `/api/usuarios/[id]` | `ADMIN` | Edita rol, habilita/deshabilita (protege último `ADMIN`) o restablece clave. |
| `POST` | `/api/perfil/password` | `ADMIN`/`EMISOR` | Cambia la contraseña del usuario autenticado validando la clave actual. |

---

## 4. Integración Externa — IoneTax API v1.2.0

- **Cargar CAF:** `POST {IONETAX_API_URL}/api/v1/timbrajes/cargar` (Header `x-api-key`, body `{ rutEmpresa, cafXml }`).
- **Emitir DTE:** `POST {IONETAX_API_URL}/api/v1/dtes/emitir` (Header `x-api-key`, body `EmitirDteApiPayload` con `totales`, `detalles`, `receptor` y `referencias[]` para NC/ND).
- **Previsualización PDF (sin folio):** `POST {IONETAX_API_URL}/api/v1/dtes/previsualizar-pdf?formato=carta|termico`.
- **PDF y XML Oficial:** `GET {IONETAX_API_URL}/api/v1/dtes/:id/pdf?formato=carta|termico` y `GET {IONETAX_API_URL}/api/v1/dtes/:id/xml`.
- **Certificados Digitales:** `GET /api/v1/certificados/empresa/:rutEmpresa`, `POST /api/v1/certificados/cargar` (`{ rutEmpresa, pfxBase64, password }`) y `DELETE /api/v1/certificados/:certId`. *(No existe descarga del `.pfx` por seguridad de la llave privada).*
