import type { AthleteProfileDto, SportDto } from '@corner/shared';
import { describe, expect, it } from 'vitest';
import {
  buildProfileForm,
  numericErrorKey,
  patchProfileForm,
  selectableSports,
  setSportLevel,
  stepForApiError,
  toggleEquipment,
  toggleSport,
  toProfileDto,
} from './profile-form';

const profile: AthleteProfileDto = {
  sex: 'FEMALE',
  heightCm: 168,
  weightKg: 61.5,
  bodyFatPct: null,
  level: 'INTERMEDIATE',
  goal: 'CONDITIONING',
  activityLevel: 'MODERATE',
  daysPerWeek: 4,
  sessionMinutes: 60,
  injuriesNotes: null,
  sports: [{ code: 'MUAY_THAI', level: 'ADVANCED' }],
  equipment: ['HEAVY_BAG', 'JUMP_ROPE'],
  dietRestrictions: ['VEGAN'],
};

describe('profile form', () => {
  it('validates ranges like the API', () => {
    const f = buildProfileForm();
    const body = f.controls.body.controls;
    body.heightCm.setValue(119);
    expect(body.heightCm.errors).toHaveProperty('min');
    body.heightCm.setValue(170.5);
    expect(body.heightCm.errors).toEqual({ integer: true });
    body.weightKg.setValue(251);
    expect(body.weightKg.errors).toHaveProperty('max');
    body.bodyFatPct.setValue(null);
    expect(body.bodyFatPct.valid).toBe(true);
    body.bodyFatPct.setValue(2);
    expect(body.bodyFatPct.invalid).toBe(true);
    f.controls.schedule.controls.sessionMinutes.setValue(10);
    expect(f.controls.schedule.invalid).toBe(true);
    expect(f.controls.sports.controls.sports.errors).toEqual({ sportRequired: true });
    f.controls.health.controls.injuriesNotes.setValue('x'.repeat(1001));
    expect(f.controls.health.invalid).toBe(true);
  });

  it('round-trips a profile and drops diet restrictions for free users', () => {
    const f = buildProfileForm();
    patchProfileForm(f, profile);
    expect(f.valid).toBe(true);
    expect(toProfileDto(f, true)).toEqual(profile);
    expect(toProfileDto(f, false).dietRestrictions).toEqual([]);
  });

  it('normalises empty optional values and coerces strings', () => {
    const f = buildProfileForm();
    patchProfileForm(f, profile);
    f.controls.body.controls.bodyFatPct.setValue('' as unknown as number);
    f.controls.body.controls.weightKg.setValue('70.2' as unknown as number);
    f.controls.health.controls.injuriesNotes.setValue('   ');
    const dto = toProfileDto(f, true);
    expect(dto.bodyFatPct).toBeNull();
    expect(dto.weightKg).toBe(70.2);
    expect(dto.injuriesNotes).toBeNull();
  });

  it('drops sports and equipment no longer in the catalog', () => {
    const f = buildProfileForm();
    patchProfileForm(f, profile, {
      sports: [{ code: 'BOXING' } as SportDto],
      equipment: [{ code: 'HEAVY_BAG' }],
    });
    expect(f.controls.sports.controls.sports.value).toEqual([]);
    expect(f.controls.equipment.controls.equipment.value).toEqual(['HEAVY_BAG']);
  });

  it('hides grappling sports', () => {
    const sports = [
      { code: 'BOXING', category: 'STRIKING' },
      { code: 'BJJ', category: 'GRAPPLING' },
    ] as SportDto[];
    expect(selectableSports(sports).map((s) => s.code)).toEqual(['BOXING']);
  });

  it('toggles sports and their levels', () => {
    let list = toggleSport([], 'BOXING', 'BEGINNER');
    list = toggleSport(list, 'KARATE', 'ADVANCED');
    list = setSportLevel(list, 'BOXING', 'COMPETITOR');
    expect(list).toEqual([
      { code: 'BOXING', level: 'COMPETITOR' },
      { code: 'KARATE', level: 'ADVANCED' },
    ]);
    expect(toggleSport(list, 'BOXING', 'BEGINNER')).toEqual([
      { code: 'KARATE', level: 'ADVANCED' },
    ]);
  });

  it('keeps "no equipment" exclusive', () => {
    expect(toggleEquipment(['DUMBBELLS'], 'NONE')).toEqual(['NONE']);
    expect(toggleEquipment(['NONE'], 'BOX')).toEqual(['BOX']);
    expect(toggleEquipment(['BOX', 'DUMBBELLS'], 'BOX')).toEqual(['DUMBBELLS']);
  });

  it('maps API errors to wizard steps and errors to keys', () => {
    expect(stepForApiError('OUT_OF_RANGE', { field: 'sessionMinutes' })).toBe(2);
    expect(stepForApiError('UNKNOWN_SPORT', { codes: ['X'] })).toBe(3);
    expect(stepForApiError('UNKNOWN_EQUIPMENT', null)).toBe(4);
    expect(stepForApiError('NETWORK_ERROR', null)).toBeNull();
    expect(numericErrorKey({ required: true })).toBe('onboarding.validation.required');
    expect(numericErrorKey({ max: { max: 1 } })).toBe('onboarding.validation.range');
    expect(numericErrorKey(null)).toBeNull();
  });
});
