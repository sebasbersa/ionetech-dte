# Informe Ejecutivo — Portal Web de Facturación Electrónica (Ionetech DTE)

**Organización:** Ionetech SpA (`https://ionetech.cl`)  
**Autor:** Sebastián Berríos Said — Ingeniería en Informática (IPSS)  
**Fecha:** Diciembre 2026

---

## 1. Problema Identificado

Ionetech SpA disponía de su motor de facturación electrónica **IoneTax API** (encargado de la firma digital XML, timbraje y comunicación SOAP/REST con el Servicio de Impuestos Internos), pero carecía de un portal web operativo para el equipo administrativo y de ventas. Como consecuencia, la emisión de facturas, boletas y notas de crédito/débito dependía de invocaciones técnicas manuales sobre JSON/XML, sin control preventivo de stock o vencimiento de folios CAF, sin historial centralizado de documentos emitidos y con alto riesgo de errores operativos en el cálculo de IVA, validación de RUT y duplicación de comprobantes recurrentes.

---

## 2. Solución Implementada

Se diseñó y construyó **Ionetech DTE**, una aplicación web full-stack en **Next.js 15, TypeScript, Prisma y PostgreSQL**, desplegable en la nube y conectada de forma segura con **IoneTax API v1.2.0** mediante una capa de integración desacoplada (`HttpIonetaxClient` / `MockIonetaxClient`).

La solución cubre de extremo a extremo los 8 requerimientos funcionales comprometidos (`RF_01` a `RF_08`):
- **Seguridad y Roles (`RF_01`):** Autenticación con contraseñas encriptadas (`bcryptjs`), sesiones JWT `HttpOnly` con expiración a 60 minutos y separación de privilegios (`ADMIN` y `EMISOR`).
- **Configuración Tributaria y Folios CAF (`RF_02`, `RF_07`, `RF_08`):** Administración de datos de la empresa con validación de RUT Módulo 11, carga automática de archivos CAF `.xml` del SII con sincronización hacia IoneTax y un panel ejecutivo de alertas preventivas para evitar quiebres de folios o certificados vencidos.
- **Emisión Integral de DTEs (`RF_03`, `RF_04`, `RF_05`):** Emisión de Facturas Afectas (`33`), Facturas Exentas (`34`), Boletas (`39`), Notas de Crédito (`61`) y Notas de Débito (`56`) con referencias tributarias SII (`CodRef` 1/2/3), bloqueo transaccional `SELECT ... FOR UPDATE` para evitar colisión de folios y duplicación en un clic de documentos anteriores.
- **Trazabilidad y Documentos (`RF_06`):** Historial filtrable por tipo, folio, fecha, estado y cliente, con representación impresa lista para PDF y descarga directa del XML tributario.

---

## 3. Impacto y Beneficios Operativos

- **Reducción de errores tributarios y rechazos SII:** La validación automática de RUT, el cálculo exacto de neto/exento/IVA y el bloqueo preventivo de CAF agotados o vencidos eliminan los errores manuales previos a la transmisión.
- **Agilidad en la operación comercial:** La duplicación de facturas recurrentes (`RF_04`) y la generación asistida de Notas de Crédito/Débito desde el historial (`RF_05`) reducen el tiempo de emisión de minutos de edición técnica a segundos en una interfaz guiada.
- **Continuidad operativa y trazabilidad:** El tablero de alertas tempranas (`RF_08`) previene detenciones de facturación por falta de folios o vencimiento de certificado digital, mientras que el historial local en PostgreSQL garantiza auditoría inmediata sin depender exclusivamente de consultas externas.
- **Calidad y mantenibilidad verificada:** La arquitectura modular bajo principios SOLID cuenta con **33 pruebas unitarias automatizadas** en Vitest y una cobertura superior al **93%** en las capas de dominio y servicios, facilitando futuras extensiones del producto comercial de Ionetech SpA.
