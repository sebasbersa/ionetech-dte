# Informe Ejecutivo — Ionetech DTE

**Organización:** Ionetech SpA (`https://ionetech.cl`)  
**Autor:** Sebastián Berríos Said — Ingeniería en Informática (IPSS)  
**Fecha:** Diciembre 2026

---

## 1. Problema

Ionetech SpA ya contaba con **IoneTax API** para firmar XML, timbrar documentos y comunicarse con el SII, pero no tenía un portal web operativo para el equipo administrativo y comercial. Emitir facturas o boletas requería apoyo técnico directo sobre JSON/XML, sin control preventivo de folios CAF, sin carga múltiple de lotes ni historial centralizado para duplicar documentos o gestionar clientes.

---

## 2. Solución Implementada

Se desarrolló **Ionetech DTE**, una aplicación web full-stack construida con **Next.js 15, TypeScript, Prisma ORM y PostgreSQL 16 (6 tablas)**, conectada vía REST con **IoneTax API v1.2.0** mediante una capa desacoplada (`HttpIonetaxClient` / `MockIonetaxClient`).

El sistema cubre los 8 requerimientos funcionales comprometidos (`RF_01` a `RF_08`) e incorpora gestión de clientes, usuarios, perfil y certificados digitales:
- **Seguridad y roles (`RF_01`):** autenticación con `bcryptjs`, cookies JWT `HttpOnly` (60 min), rate limiting en login, revocación de sesiones al deshabilitar usuarios o cambiar contraseña (`tokenVersion`) y separación entre `ADMIN` y `EMISOR`.
- **Empresa, clientes, CAF y certificados (`RF_02`, `RF_07`, `RF_08`):** mantenedor de datos tributarios con validación de RUT Módulo 11, CRUD de clientes, carga múltiple de archivos CAF `.xml` sincronizados con IoneTax (sin exponer `<RSASK>`), alertas preventivas de stock/vencimiento y administración de certificados digitales vía proxy directo a la API sin guardar archivos `.pfx` en la base de datos local.
- **Emisión, duplicación y notas (`RF_03`, `RF_04`, `RF_05`):** emisión de Facturas Afectas (`33`), Exentas (`34`), Boletas (`39`), Notas de Crédito (`61`) y Débito (`56`) con previsualización previa, bloqueo transaccional `SELECT ... FOR UPDATE`, referencias SII y descarga automática del PDF oficial (`Carta` o `80mm`) desde IoneTax API.
- **Historial y documentos (`RF_06`):** consulta local en PostgreSQL con filtros combinados, visor de detalle, descarga de PDF (`Carta` / `80mm`), duplicación rápida y acceso directo a Nota de Crédito.

---

## 3. Impacto Operativo y Calidad

- **Menos errores manuales:** validación de RUT, cálculo automático de IVA/neto/exento y bloqueo de emisión cuando un CAF está vencido o agotado.
- **Operación más rápida:** carga múltiple de CAFs sin esperar a agotar el vigente, creación automática de clientes al facturar y duplicación de documentos en un clic.
- **Validación real en producción:** probado de extremo a extremo contra el SII verificando la recepción y el contenido de una boleta emitida desde el portal.
- **Respaldo técnico:** arquitectura modular bajo principios SOLID, **43/43 pruebas unitarias aprobadas** en Vitest (`82,6%` cobertura global; `90,99%` en `src/domain/`) y correcciones de seguridad y QA aplicadas.
