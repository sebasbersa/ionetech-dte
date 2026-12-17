# Ionetech DTE — Portal Web de Facturación Electrónica

Portal web corporativo desarrollado para **Ionetech SpA** que simplifica y centraliza la emisión, gestión de folios CAF, consulta histórica y descarga de Documentos Tributarios Electrónicos (DTE) chilenos, integrándose con la API REST **IoneTax v1.2.0** para timbraje y envío ante el Servicio de Impuestos Internos (SII).

---

## Arquitectura y Stack Tecnológico

- **Frontend & Backend (Full-Stack):** Next.js 15 (App Router), React 19, TypeScript 5.8, Tailwind CSS v4.
- **Base de Datos y ORM:** PostgreSQL 16 (Docker) + Prisma ORM 6 (modelo normalizado en 3FN).
- **Autenticación y Seguridad:** Sesiones JWT (`HS256` con `jose`) en cookies `HttpOnly` con expiración de 60 minutos y contraseñas con `bcryptjs`. Control de acceso por roles (`ADMIN` / `EMISOR`).
- **Motor Tributario Externo:** API REST `IoneTax` (`HttpIonetaxClient` en producción/nube y `MockIonetaxClient` para pruebas locales sin conexión).
- **Pruebas Unitarias:** Vitest 3 + `@vitest/coverage-v8`.

---

## Requerimientos Funcionales Implementados

| ID | Requerimiento | Estado |
| :--- | :--- | :--- |
| `RF_01` | Inicio de sesión seguro y control de roles (`ADMIN` / `EMISOR`) | Implementado |
| `RF_02` | Gestión de datos tributarios de la empresa emisora | Implementado |
| `RF_03` | Emisión de Facturas Afectas (`33`), Exentas (`34`) y Boletas (`39`) | Implementado |
| `RF_04` | Duplicación rápida de documentos emitidos anteriormente | Implementado |
| `RF_05` | Emisión de Notas de Crédito (`61`) y Débito (`56`) con referencia SII | Implementado |
| `RF_06` | Historial local con filtros avanzados, visor PDF imprimible y descarga XML | Implementado |
| `RF_07` | Carga, validación XML y sincronización de folios CAF | Implementado |
| `RF_08` | Alertas preventivas de bajo stock, vencimiento de CAF y certificado digital | Implementado |

---

## Requisitos Previos

- **Node.js** 20 o superior (`npm` incluido)
- **Docker** y **Docker Compose** (para levantar PostgreSQL 16 localmente) o una instancia PostgreSQL 16+ en la nube

---

## Instalación y Ejecución Local

1. **Clonar el repositorio e ingresar al directorio:**
   ```bash
   git clone https://github.com/sebasbersa/ionetech-dte.git
   cd ionetech-dte
   ```

2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Configurar variables de entorno:**
   Copia `.env.example` a `.env` y completa los valores según tu entorno:
   ```bash
   cp .env.example .env
   ```
   Variables principales:
   - `DATABASE_URL`: Cadena de conexión PostgreSQL (por defecto apunta al contenedor Docker en el puerto `5439`).
   - `SESSION_SECRET`: Clave secreta para firmar tokens JWT (obligatoria en producción).
   - `IONETAX_MOCK_MODE`: `"true"` para usar el simulador local o `"false"` para conectar a la API real en la nube.
   - `IONETAX_API_URL` y `IONETAX_API_KEY`: URL base y API key de IoneTax cuando `IONETAX_MOCK_MODE="false"`.

4. **Levantar la base de datos PostgreSQL:**
   ```bash
   docker compose up -d
   ```

5. **Sincronizar el esquema Prisma y poblar datos iniciales:**
   ```bash
   npm run db:push
   npm run db:seed
   ```

6. **Iniciar en modo desarrollo o producción:**
   ```bash
   # Desarrollo
   npm run dev

   # Producción
   npm run build
   npm run start
   ```
   La aplicación quedará disponible en `http://localhost:3000`.

---

## Ejecución de Pruebas Unitarias y Cobertura

```bash
# Ejecutar suite de pruebas unitarias
npm test

# Ejecutar pruebas con reporte de cobertura V8
npm run test:coverage
```

---

## Estructura del Proyecto

```text
├── docs/                      # Documentación de arquitectura, APIs e informe ejecutivo
├── prisma/
│   ├── schema.prisma          # Modelo relacional 3FN en PostgreSQL
│   └── seed.ts                # Datos iniciales de empresa, usuarios y certificados
├── src/
│   ├── app/
│   │   ├── api/               # Route Handlers REST (auth, empresa, caf, dtes)
│   │   ├── caf/               # Carga y estado de archivos CAF XML
│   │   ├── emitir/            # Formulario de emisión (33, 34, 39, 56, 61) y duplicación
│   │   ├── empresa/           # Configuración tributaria de Ionetech SpA
│   │   ├── historial/         # Historial, filtros, visor PDF imprimible y descarga XML
│   │   ├── login/             # Inicio de sesión
│   │   └── page.tsx           # Dashboard ejecutivo y alertas preventivas
│   ├── components/            # AppShell y componentes de navegación
│   ├── domain/                # Reglas de negocio puras (SOLID): auth, caf, dte, historial, rut
│   ├── lib/                   # Cliente Prisma y gestión de sesiones JWT
│   ├── services/              # Integración con IoneTax API (HttpIonetaxClient / MockIonetaxClient)
│   └── middleware.ts          # Protección de rutas y RBAC
├── tests/                     # Pruebas unitarias en Vitest
├── docker-compose.yml         # Servicio PostgreSQL 16
└── vitest.config.ts           # Configuración de Vitest y cobertura
```

---

## Credenciales Demo (Seed)

| Rol | Correo | Contraseña | Permisos |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@ionetech.cl` | `Ionetech2026!` | Acceso total (Dashboard, Emitir, Historial, Empresa, CAF) |
| `EMISOR` | `emisor@ionetech.cl` | `Emisor2026!` | Operación diaria (Dashboard, Emitir DTE, Historial) |
