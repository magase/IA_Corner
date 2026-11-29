import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Mismas reglas que la API (identity/domain). */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;
export const MIN_AGE = 18;
const MAX_AGE = 120;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Parsea estrictamente YYYY-MM-DD (UTC); null si no es una fecha real. */
export function parseIsoDate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return date;
}

export function ageOn(birth: Date, today: Date): number {
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < birth.getUTCMonth() ||
    (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}

/** Fecha máxima seleccionable (hoy hace 18 años), en YYYY-MM-DD. */
export function maxBirthDate(today: Date = new Date()): string {
  const d = new Date(
    Date.UTC(today.getUTCFullYear() - MIN_AGE, today.getUTCMonth(), today.getUTCDate()),
  );
  return d.toISOString().slice(0, 10);
}

export const emailValidator: ValidatorFn = (c) => {
  const v = String(c.value ?? '').trim();
  if (!v) return null;
  return v.length <= 254 && EMAIL_RE.test(v) ? null : { email: true };
};

/** Fecha de nacimiento válida y mayor de edad. */
export function birthDateValidator(today: () => Date = () => new Date()): ValidatorFn {
  return (c) => {
    const v = String(c.value ?? '');
    if (!v) return null;
    const birth = parseIsoDate(v);
    const now = today();
    if (!birth || birth.getTime() > now.getTime()) return { birthDate: true };
    const age = ageOn(birth, now);
    if (age > MAX_AGE) return { birthDate: true };
    if (age < MIN_AGE) return { underage: true };
    return null;
  };
}

/** Errores de la política de contraseñas para un email dado. */
export function passwordPolicyErrors(password: string, email: string): ValidationErrors | null {
  const errors: ValidationErrors = {};
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    errors['passwordLength'] = true;
  }
  if (!/\p{L}/u.test(password) || !/\d/.test(password)) errors['passwordChars'] = true;
  const local = email.trim().split('@')[0] ?? '';
  if (local.length >= 4 && password.toLowerCase().includes(local.toLowerCase())) {
    errors['passwordEmail'] = true;
  }
  return Object.keys(errors).length ? errors : null;
}

/**
 * Validador del control de contraseña; lee el email del control hermano `emailKey`.
 * Revalida la contraseña cuando cambie el email (ver RegisterPage).
 */
export function passwordPolicyValidator(emailKey = 'email'): ValidatorFn {
  return (c: AbstractControl) => {
    const password = String(c.value ?? '');
    if (!password) return null;
    return passwordPolicyErrors(password, String(c.parent?.get(emailKey)?.value ?? ''));
  };
}

/** Nombre visible: 1-80 caracteres tras normalizar espacios. */
export const displayNameValidator: ValidatorFn = (c) => {
  const v = String(c.value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!v) return null;
  return v.length <= 80 ? null : { displayName: true };
};
