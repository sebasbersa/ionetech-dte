# Ionetech DTE — Portal Web de Facturación Electrónica

Portal web desarrollado para **Ionetech SpA** orientado a la emisión de Documentos Tributarios Electrónicos (DTE), administración de folios CAF, gestión de clientes, usuarios y consulta histórica, integrado mediante API REST con **IoneTax v1.2.0** para timbraje, PDF oficial y envío al Servicio de Impuestos Internos (SII).

---

## Stack Tecnológico

- **Full-Stack:** Next.js 15 (App Router), React 19, TypeScript 5.8, Tailwind CSS v4.
- **Base de Datos y ORM:** PostgreSQL 16 (Docker) + Prisma ORM 6 (6 tablas en 3FN).
- **Seguridad:** Contraseñas con `bcryptjs`, sesiones JWT (`HS256` con `jose`) en cookies `HttpOnly` (60 min), revocación inmediata por `tokenVersion`, rate limiting en login, cabeceras HTTP de seguridad (CSP, `X-Frame-Options`, `nosniff`) y control de acceso por roles (`ADMIN` / `EMISOR`).
- **Motor Tributario:** IoneTax API v1.2.0 (`HttpIonetaxClient` para entorno conectado y `MockIonetaxClient` para pruebas sin red).
- **Pruebas:** Vitest 3 + `@vitest/coverage-v8` (`43` pruebas unitarias).

---

## Requerimientos Funcionales Implementados

| ID | Requerimiento | Estado |
| :--- | :--- | :--- |
| `RF_01` | Login seguro, control de roles (`ADMIN`/`EMISOR`), mantenedor `/usuarios` y `/perfil` | Implementado |
| `RF_02` | Datos tributarios de la empresa emisora (`/empresa`) y mantenedor de `/clientes` | Implementado |
| `RF_03` | Emisión de Facturas Afectas (`33`), Exentas (`34`) y Boletas (`39`) con previsualización y PDF oficial (`Carta` / `80mm`) | Implementado |
| `RF_04` | Duplicación de documentos emitidos anteriormente | Implementado |
| `RF_05` | Emisión de Notas de Crédito (`61`) y Débito (`56`) con `referencias[]` SII | Implementado |
| `RF_06` | Historial local con filtros combinados, visor y descarga de PDF oficial (`Carta` / `80mm`) vía IoneTax API | Implementado |
| `RF_07` | Carga, validación XML y sincronización de lotes CAF (soporte de carga múltiple) | Implementado |
| `RF_08` | Alertas preventivas de folios CAF y gestión de certificados digitales vía proxy a IoneTax API (`/certificados`) | Implementado |

---

## Requisitos Previos

- **Node.js** 20 o superior (`npm` incluido)
- **Docker** y **Docker Compose** (o una instancia PostgreSQL 16+)

---

## Instalación y Ejecución Local

1. **Clonar e instalar dependencias:**
   ```bash
   git clone https://github.com/sebasbersa/ionetech-dte.git
   cd ionetech-dte
   npm install
   ```

2. **Configurar variables de entorno:**
   ```bash
   cp .env.example .env
   ```
   Variables principales:
   - `DATABASE_URL`: conexión PostgreSQL (por defecto apunta al contenedor Docker en el puerto `5439`).
   - `SESSION_SECRET`: secreto para firmar cookies JWT (obligatorio en producción).
   - `IONETAX_MOCK_MODE`: `"true"` para modo simulado local o `"false"` para conectar con IoneTax API.
   - `IONETAX_API_URL` y `IONETAX_API_KEY`: URL base (sin `/api/v1`) y clave de acceso de IoneTax.

3. **Levantar PostgreSQL, sincronizar tablas y crear usuarios base:**
   ```bash
   docker compose up -d
   npm run db:push
   npm run db:seed
   ```
   > El script `prisma/seed.ts` crea una empresa base y dos cuentas iniciales de prueba local (`ADMIN` y `EMISOR`). Revisa `prisma/seed.ts` para conocer los accesos locales y cambia las contraseñas desde `/perfil` o `/usuarios` antes de usar el sistema en un entorno productivo.

4. **Iniciar la aplicación:**
   ```bash
   # Desarrollo
   npm run dev

   # Producción
   npm run build
   npm run start
   ```
   Disponible en `http://localhost:3000`.

---

## Pruebas Unitarias y Cobertura

```bash
npm test
npm run test:coverage
```

---

## Estructura del Proyecto

```text
├── docs/                      # Documentación de arquitectura, APIs, informe ejecutivo y diagramas
├── prisma/
│   ├── schema.prisma          # Modelo relacional 3FN en PostgreSQL (6 tablas)
│   └── seed.ts                # Datos iniciales de empresa y usuarios base
├── src/
│   ├── app/
│   │   ├── api/               # Route Handlers REST (auth, empresa, caf, certificados, clientes, usuarios, perfil, dtes)
│   │   ├── caf/               # Carga y estado de archivos CAF XML
│   │   ├── certificados/      # Gestión de certificados digitales (.pfx/.p12) vía proxy IoneTax API (solo ADMIN)
│   │   ├── clientes/          # Mantenedor CRUD de clientes receptores
│   │   ├── emitir/            # Emisión (33, 34, 39, 56, 61), previsualización y descarga PDF Carta/80mm
│   │   ├── empresa/           # Configuración tributaria del emisor
│   │   ├── historial/         # Historial, filtros, visor, PDF Carta/80mm, duplicación y NC
│   │   ├── login/             # Inicio de sesión
│   │   ├── perfil/            # Cambio de contraseña propia
│   │   ├── usuarios/          # Administración de usuarios, roles y edición (solo ADMIN)
│   │   └── page.tsx           # Resumen y alertas preventivas
│   ├── components/            # AppShell y navegación responsiva por rol
│   ├── domain/                # Reglas de negocio puras: auth, caf, cliente, date, dte, historial, rut
│   ├── lib/                   # Cliente Prisma, sesiones JWT y rate limiting
│   ├── services/              # Integración con IoneTax API (HttpIonetaxClient / MockIonetaxClient)
│   └── middleware.ts          # Protección de rutas y RBAC
├── tests/                     # 7 suites (43 pruebas unitarias en Vitest)
├── docker-compose.yml         # Servicio PostgreSQL 16
└── vitest.config.ts           # Configuración de Vitest y cobertura V8
```
