export const CLIENTE_MAX_LENGTHS = {
  razonSocial: 150,
  giro: 150,
  direccion: 150,
  comuna: 80,
  ciudad: 80,
  correo: 120,
} as const;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateClienteFieldLength(
  field: keyof typeof CLIENTE_MAX_LENGTHS,
  value: string
): string | null {
  const max = CLIENTE_MAX_LENGTHS[field];
  if (value.length > max) {
    return `El campo ${field} admite máximo ${max} caracteres`;
  }
  return null;
}

export function validateClienteEmail(correo: string): string | null {
  if (correo.length > CLIENTE_MAX_LENGTHS.correo || !EMAIL_REGEX.test(correo)) {
    return "Correo electrónico inválido (máx. 120 caracteres)";
  }
  return null;
}
