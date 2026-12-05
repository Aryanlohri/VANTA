// ============================================
// Auth Service — Subscription Model
// ============================================

import { getDb } from '../config/database';

export interface Subscription {
  id: string;
  user_id: string;
  plan: 'free' | 'pro' | 'team';
  status: 'active' | 'cancelled' | 'expired' | 'past_due';
  billing_cycle: 'monthly' | 'annual';
  razorpay_subscription_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_customer_id: string | null;
  reviews_limit: number;
  reviews_used: number;
  current_period_start: string | null;
  current_period_end: string | null;
  created_at: string;
  updated_at: string;
}

/** Temporary global hard limit per user per month */
export const HARD_MONTHLY_REVIEW_LIMIT = 4;

/** Plan limits configuration (capped at HARD_MONTHLY_REVIEW_LIMIT for now) */
const PLAN_LIMITS = {
  free: HARD_MONTHLY_REVIEW_LIMIT,
  pro: HARD_MONTHLY_REVIEW_LIMIT,
  team: HARD_MONTHLY_REVIEW_LIMIT,
} as const;

const TABLE = 'auth.subscriptions';

export function computeMonthlyPeriod(now = new Date()): { start: string; end: string } {
  const start = new Date(now);
  const end = new Date(now);
  end.setMonth(end.getMonth() + 1);
  return { start: start.toISOString(), end: end.toISOString() };
}

export function isBillingPeriodExpired(
  periodEnd: string | Date | null | undefined,
  now = new Date()
): boolean {
  if (!periodEnd) return false;
  const endMs = new Date(periodEnd).getTime();
  return Number.isFinite(endMs) && now.getTime() >= endMs;
}

export function getEffectiveMonthlyLimit(storedLimit?: number | null): number {
  if (!storedLimit || storedLimit <= 0) return HARD_MONTHLY_REVIEW_LIMIT;
  return Math.min(storedLimit, HARD_MONTHLY_REVIEW_LIMIT);
}

export const SubscriptionModel = {
  /** Get or create a subscription for a user, ensuring monthly period and hard cap are current */
  async getOrCreate(userId: string): Promise<Subscription> {
    const existing: Subscription | undefined = await getDb()(TABLE).where({ user_id: userId }).first();
    if (existing) {
      return this.syncMonthlyWindow(existing);
    }

    const period = computeMonthlyPeriod();
    const [sub] = await getDb()(TABLE)
      .insert({
        user_id: userId,
        plan: 'free',
        status: 'active',
        billing_cycle: 'monthly',
        reviews_limit: HARD_MONTHLY_REVIEW_LIMIT,
        reviews_used: 0,
        current_period_start: period.start,
        current_period_end: period.end,
      })
      .returning('*');
    return sub;
  },

  /** Reset usage when monthly window expires and clamp stored limit to HARD_MONTHLY_REVIEW_LIMIT */
  async syncMonthlyWindow(sub: Subscription): Promise<Subscription> {
    const expired = isBillingPeriodExpired(sub.current_period_end);
    const missingPeriod = !sub.current_period_start || !sub.current_period_end;
    const clampedLimit = getEffectiveMonthlyLimit(sub.reviews_limit);
    const needsLimitClamp = sub.reviews_limit !== clampedLimit;

    if (!expired && !missingPeriod && !needsLimitClamp) {
      return sub;
    }

    const period = computeMonthlyPeriod();
    const updates: Record<string, unknown> = {
      reviews_limit: clampedLimit,
      updated_at: getDb().fn.now(),
    };

    if (expired) {
      updates.reviews_used = 0;
      updates.current_period_start = period.start;
      updates.current_period_end = period.end;
    } else if (missingPeriod) {
      updates.current_period_start = period.start;
      updates.current_period_end = period.end;
    }

    const [updated] = await getDb()(TABLE)
      .where({ id: sub.id })
      .update(updates)
      .returning('*');
    return updated || sub;
  },

  /** Get subscription by user ID */
  async getByUserId(userId: string): Promise<Subscription | null> {
    return (await getDb()(TABLE).where({ user_id: userId }).first()) || null;
  },

  /** Get subscription by Razorpay subscription ID */
  async getByRazorpayId(razorpaySubId: string): Promise<Subscription | null> {
    return (await getDb()(TABLE).where({ razorpay_subscription_id: razorpaySubId }).first()) || null;
  },

  /** Activate a paid plan after successful payment */
  async activatePlan(
    userId: string,
    plan: 'pro' | 'team',
    billingCycle: 'monthly' | 'annual',
    razorpayData: {
      subscription_id?: string;
      payment_id?: string;
      customer_id?: string;
    }
  ): Promise<Subscription> {
    const period = computeMonthlyPeriod();
    const periodEnd = new Date(period.start);
    if (billingCycle === 'monthly') {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    } else {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    }

    const [sub] = await getDb()(TABLE)
      .where({ user_id: userId })
      .update({
        plan,
        status: 'active',
        billing_cycle: billingCycle,
        razorpay_subscription_id: razorpayData.subscription_id || null,
        razorpay_payment_id: razorpayData.payment_id || null,
        razorpay_customer_id: razorpayData.customer_id || null,
        reviews_limit: PLAN_LIMITS[plan],
        reviews_used: 0,
        current_period_start: period.start,
        current_period_end: periodEnd.toISOString(),
        updated_at: getDb().fn.now(),
      })
      .returning('*');

    await getDb()('auth.users').where({ id: userId }).update({ plan, updated_at: getDb().fn.now() });

    return sub;
  },

  /** Cancel subscription (reverts to free at period end) */
  async cancel(userId: string): Promise<Subscription> {
    const [sub] = await getDb()(TABLE)
      .where({ user_id: userId })
      .update({ status: 'cancelled', updated_at: getDb().fn.now() })
      .returning('*');
    return sub;
  },

  /**
   * Atomically check and increment the review usage counter, enforcing both
   * the subscription limit and HARD_MONTHLY_REVIEW_LIMIT (4 / month).
   */
  async atomicIncrementUsage(userId: string): Promise<{
    allowed: boolean;
    used: number;
    limit: number;
  }> {
    const sub = await this.getOrCreate(userId);
    const effectiveLimit = getEffectiveMonthlyLimit(sub.reviews_limit);

    const result = await getDb()(TABLE)
      .where({ id: sub.id })
      .whereRaw('reviews_used < LEAST(reviews_limit, ?)', [HARD_MONTHLY_REVIEW_LIMIT])
      .update({
        reviews_used: getDb().raw('reviews_used + 1'),
        updated_at: getDb().fn.now(),
      })
      .returning(['reviews_used', 'reviews_limit']);

    if (result.length === 0) {
      return { allowed: false, used: sub.reviews_used, limit: effectiveLimit };
    }

    const updated = result[0];
    return {
      allowed: true,
      used: updated.reviews_used,
      limit: getEffectiveMonthlyLimit(updated.reviews_limit),
    };
  },

  /** Reset monthly usage */
  async resetUsage(userId: string): Promise<void> {
    const period = computeMonthlyPeriod();
    await getDb()(TABLE).where({ user_id: userId }).update({
      reviews_used: 0,
      current_period_start: period.start,
      current_period_end: period.end,
      updated_at: getDb().fn.now(),
    });
  },
};
