/**
 * Valida y convierte una fecha ISO YYYY-MM-DD en objeto Date UTC verificando
 * que la fecha exista realmente en el calendario (rechaza 2026-99-99, 2026-02-29, etc.).
 */
export function parseIsoCalendarDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}
