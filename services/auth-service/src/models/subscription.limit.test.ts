import { describe, it, expect } from 'vitest';
import {
  HARD_MONTHLY_REVIEW_LIMIT,
  computeMonthlyPeriod,
  isBillingPeriodExpired,
  getEffectiveMonthlyLimit,
} from './subscription.model';

describe('Monthly Review Quota Hard Limit', () => {
  it('enforces a hard cap of 4 reviews per month', () => {
    expect(HARD_MONTHLY_REVIEW_LIMIT).toBe(4);
    expect(getEffectiveMonthlyLimit(undefined)).toBe(4);
    expect(getEffectiveMonthlyLimit(0)).toBe(4);
    expect(getEffectiveMonthlyLimit(3)).toBe(3);
    expect(getEffectiveMonthlyLimit(5)).toBe(4);
    expect(getEffectiveMonthlyLimit(100)).toBe(4);
  });

  it('computes a 1-month rolling billing period and detects expiration', () => {
    const now = new Date('2026-12-05T08:00:00.000Z');
    const period = computeMonthlyPeriod(now);
    expect(new Date(period.end).getTime()).toBeGreaterThan(new Date(period.start).getTime());

    expect(isBillingPeriodExpired(period.end, new Date('2026-12-20T08:00:00.000Z'))).toBe(false);
    expect(isBillingPeriodExpired(period.end, new Date('2027-01-05T08:00:00.000Z'))).toBe(true);
    expect(isBillingPeriodExpired(null, now)).toBe(false);
  });
});
