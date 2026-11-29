import { FormControl, FormGroup } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import {
  ageOn,
  birthDateValidator,
  displayNameValidator,
  emailValidator,
  maxBirthDate,
  parseIsoDate,
  passwordPolicyErrors,
  passwordPolicyValidator,
} from './auth-validators';

const today = new Date(Date.UTC(2026, 10, 27));

describe('auth validators', () => {
  it('parses only real ISO dates', () => {
    expect(parseIsoDate('2000-02-29')).not.toBeNull();
    expect(parseIsoDate('2001-02-29')).toBeNull();
    expect(parseIsoDate('2001-2-3')).toBeNull();
  });

  it('computes age respecting the birthday', () => {
    expect(ageOn(new Date(Date.UTC(2008, 10, 27)), today)).toBe(18);
    expect(ageOn(new Date(Date.UTC(2008, 10, 28)), today)).toBe(17);
    expect(maxBirthDate(today)).toBe('2008-11-27');
  });

  it('validates birth date and age', () => {
    const v = birthDateValidator(() => today);
    expect(v(new FormControl('2008-11-27'))).toBeNull();
    expect(v(new FormControl('2008-11-28'))).toEqual({ underage: true });
    expect(v(new FormControl('2030-01-01'))).toEqual({ birthDate: true });
    expect(v(new FormControl('1800-01-01'))).toEqual({ birthDate: true });
    expect(v(new FormControl('nope'))).toEqual({ birthDate: true });
    expect(v(new FormControl(''))).toBeNull();
  });

  it('applies the password policy', () => {
    expect(passwordPolicyErrors('short1', 'a@b.co')).toMatchObject({ passwordLength: true });
    expect(passwordPolicyErrors('onlyletterss', 'a@b.co')).toMatchObject({ passwordChars: true });
    expect(passwordPolicyErrors('1234567890', 'a@b.co')).toMatchObject({ passwordChars: true });
    expect(passwordPolicyErrors('xxjuanpe99xx', 'juanpe@mail.com')).toEqual({
      passwordEmail: true,
    });
    expect(passwordPolicyErrors('ñandú12345', 'a@b.co')).toBeNull();
  });

  it('reads the sibling email control', () => {
    const g = new FormGroup({
      email: new FormControl('maria@x.es'),
      password: new FormControl('soymaria123', passwordPolicyValidator('email')),
    });
    // Al construirse aún no tiene padre: se revalida igual que hace la página.
    g.controls.password.updateValueAndValidity();
    expect(g.controls.password.errors).toEqual({ passwordEmail: true });
    g.controls.email.setValue('otra@x.es');
    g.controls.password.updateValueAndValidity();
    expect(g.controls.password.errors).toBeNull();
  });

  it('validates email and display name', () => {
    expect(emailValidator(new FormControl('a@b.co'))).toBeNull();
    expect(emailValidator(new FormControl('a@b'))).toEqual({ email: true });
    expect(displayNameValidator(new FormControl('x'.repeat(80)))).toBeNull();
    expect(displayNameValidator(new FormControl('x'.repeat(81)))).toEqual({ displayName: true });
  });
});
