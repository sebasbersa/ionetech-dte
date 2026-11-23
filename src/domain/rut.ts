/**
 * Validador y formateador de RUT chileno utilizando algoritmo Módulo 11.
 * Principio SOLID (S - Single Responsibility): Encapsula exclusivamente
 * la lógica de validación y normalización tributaria de RUTs.
 */
export class RutValidator {
  /**
   * Limpia puntos y espacios, dejando formato estándar XXXXXXXX-D en mayúsculas.
   */
  static normalize(rut: string): string {
    const clean = rut.replace(/[^0-9kK]/g, "").toUpperCase();
    if (clean.length < 2) {
      return clean;
    }
    const body = clean.slice(0, -1);
    const dv = clean.slice(-1);
    return `${body}-${dv}`;
  }

  /**
   * Calcula el dígito verificador esperado para el cuerpo numérico de un RUT.
   */
  static computeCheckDigit(body: string): string {
    const digits = body.replace(/\D/g, "");
    if (!digits) {
      throw new Error("El cuerpo del RUT debe contener dígitos");
    }

    let sum = 0;
    let multiplier = 2;

    for (let i = digits.length - 1; i >= 0; i--) {
      sum += Number(digits[i]) * multiplier;
      multiplier = multiplier === 7 ? 2 : multiplier + 1;
    }

    const remainder = 11 - (sum % 11);
    if (remainder === 11) return "0";
    if (remainder === 10) return "K";
    return String(remainder);
  }

  /**
   * Valida formato y dígito verificador Módulo 11 de un RUT chileno.
   */
  static isValid(rut: string): boolean {
    if (!rut || typeof rut !== "string") return false;
    const clean = rut.replace(/[^0-9kK]/g, "").toUpperCase();
    if (clean.length < 7 || clean.length > 9) return false;

    const body = clean.slice(0, -1);
    const dv = clean.slice(-1);

    if (!/^\d+$/.test(body) || Number(body) <= 0) return false;

    return this.computeCheckDigit(body) === dv;
  }

  /**
   * Formatea un RUT válido con separadores de miles (ej: 77.262.356-9).
   */
  static formatDisplay(rut: string): string {
    const normalized = this.normalize(rut);
    const [body, dv] = normalized.split("-");
    if (!body || !dv) return rut;
    const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return `${formattedBody}-${dv}`;
  }
}
