import { describe, expect, it } from 'vitest';
import type { ExerciseCandidate, PlanDraft } from '../domain/plan-generator.js';
import {
  MAX_EXERCISES_PER_SESSION,
  validatePersonalizedPlan,
  type AiOutput,
} from './claude-plan-personalizer.js';

const CATALOG: ExerciseCandidate[] = [
  {
    slug: 'sentadilla-trasera',
    category: 'STRENGTH',
    difficulty: 'INTERMEDIATE',
    measureType: 'REPS',
    primaryMuscles: ['QUADRICEPS', 'GLUTES'],
    equipment: ['BARBELL'],
    sports: [],
    defaults: { sets: 4, reps: '6-8', seconds: null, restSec: 120 },
  },
  {
    slug: 'shadow-boxing-3r',
    category: 'SPORT_DRILL',
    difficulty: 'BEGINNER',
    measureType: 'ROUNDS',
    primaryMuscles: ['SHOULDERS', 'CORE'],
    equipment: ['NONE'],
    sports: ['BOXING', 'MUAY_THAI'],
    defaults: { sets: null, reps: null, seconds: 180, restSec: 60 },
  },
  {
    slug: 'estiramiento-isquiotibiales',
    category: 'FLEXIBILITY',
    difficulty: 'BEGINNER',
    measureType: 'TIME',
    primaryMuscles: ['HAMSTRINGS'],
    equipment: ['NONE'],
    sports: [],
    defaults: { sets: 1, reps: null, seconds: 30, restSec: 0 },
  },
];

const DRAFT: PlanDraft = {
  name: 'CONDITIONING_3D',
  goal: 'CONDITIONING',
  generatorVersion: 'det-3',
  sessions: [
    {
      dayOfWeek: 1,
      focus: 'STRENGTH_FULL',
      exercises: [
        {
          slug: 'sentadilla-trasera',
          block: 'MAIN',
          sets: 4,
          reps: '6-8',
          seconds: null,
          rounds: null,
          restSec: 120,
        },
      ],
    },
  ],
};

const ex = (over: Partial<AiOutput['plan']['sessions'][number]['exercises'][number]> = {}) => ({
  slug: 'sentadilla-trasera',
  block: 'MAIN' as const,
  sets: 4,
  reps: '6-8',
  seconds: null,
  rounds: null,
  restSec: 120,
  ...over,
});

const output = (over: Partial<AiOutput['plan']['sessions'][number]> = {}, rationale = 'ok') => ({
  plan: {
    name: 'AI_PLAN',
    sessions: [{ dayOfWeek: 1, focus: 'STRENGTH_FULL' as const, exercises: [ex()], ...over }],
  },
  rationale,
});

const rejects = (o: unknown) =>
  expect(() => validatePersonalizedPlan(o, DRAFT, CATALOG)).toThrowError(
    expect.objectContaining({ code: 'SERVICE_UNAVAILABLE', reason: 'AI_INVALID_RESPONSE' }),
  );

describe('validatePersonalizedPlan', () => {
  it('accepts a valid plan and keeps goal and version from the draft', () => {
    const r = validatePersonalizedPlan(output(), DRAFT, CATALOG);
    expect(r.plan).toMatchObject({
      name: 'AI_PLAN',
      goal: 'CONDITIONING',
      generatorVersion: 'det-3',
    });
    expect(r.plan.sessions[0]!.exercises[0]!.slug).toBe('sentadilla-trasera');
    expect(r.rationale).toBe('ok');
  });

  it('rejects exercises outside the catalog', () => {
    rejects(output({ exercises: [ex({ slug: 'ejercicio-inventado' })] }));
  });

  it('rejects out-of-range numbers', () => {
    rejects(output({ exercises: [ex({ sets: 500 })] }));
    rejects(output({ exercises: [ex({ restSec: -1 })] }));
    rejects(output({ exercises: [ex({ seconds: 99_999 })] }));
  });

  it('rejects sessions without a MAIN block or with too many exercises', () => {
    rejects(output({ exercises: [ex({ block: 'WARMUP' })] }));
    rejects(
      output({ exercises: Array.from({ length: MAX_EXERCISES_PER_SESSION + 1 }, () => ex()) }),
    );
  });

  it('rejects days or session counts that differ from the draft', () => {
    rejects(output({ dayOfWeek: 3 }));
    const two = output();
    two.plan.sessions.push({ ...two.plan.sessions[0]! });
    rejects(two);
  });

  it('rejects unknown focus values and overly long rationales', () => {
    rejects(output({ focus: 'WEIGHT_CUT' as never }));
    rejects(output({}, 'x'.repeat(5000)));
  });

  it('rejects malformed payloads', () => {
    rejects(null);
    rejects({ plan: {} });
  });
});
