/**
 * Legacy Commerce Order, Billing & Settlement Engine
 * ---------------------------------------------------------------------------
 * Standalone domain module (Order Intake, Inventory Reservation, Pricing,
 * Tax/Shipping Calculation, Fraud Checks, Webhook Dispatch, & Batch Payouts).
 *
 * NOTE: Maintained exclusively as an isolated sample repository file for
 * demonstrating VANTA's multi-chunk code analysis capabilities.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface LineItem {
  sku: string;
  name: string;
  unitPriceDollars: number;
  quantity: number;
  category: 'digital' | 'physical' | 'subscription' | 'gift_card';
  taxable: boolean;
  weightGrams?: number;
}

export interface CustomerProfile {
  id: string;
  tenantId: string;
  email: string;
  fullName: string;
  tier: 'guest' | 'standard' | 'vip';
  countryCode: string;
  stateCode?: string;
  taxExempt?: boolean;
  billingAddress: {
    line1: string;
    city: string;
    postalCode: string;
    country: string;
  };
}

export interface OrderRequest {
  orderId?: string;
  tenantId: string;
  customer: CustomerProfile;
  items: LineItem[];
  couponCode?: string;
  currency: 'USD' | 'EUR' | 'GBP' | 'INR';
  merchantWebhookUrl?: string;
  metadata?: Record<string, unknown>;
}

export interface DbConnection {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}

export interface PayoutRecord {
  payoutId: string;
  merchantId: string;
  amountDollars: number;
  currency: string;
  destinationAccount: string;
}

export interface AuditTrailEntry {
  timestamp: number;
  actor: string;
  action: string;
  payload: unknown;
}

const DEFAULT_GATEWAY_SIGNING_KEY = 'commerce-engine-dev-signing-key-local';
const TAX_RATES_BY_REGION: Record<string, number> = {
  US_CA: 0.0825,
  US_NY: 0.08875,
  US_TX: 0.0625,
  EU_DE: 0.19,
  EU_FR: 0.2,
  GB_UK: 0.2,
  IN_MH: 0.18,
};

const EXCHANGE_RATES_TO_USD: Record<string, number> = {
  USD: 1.0,
  EUR: 1.09,
  GBP: 1.27,
  INR: 0.012,
};

const PROMOTION_TABLE: Record<string, { discountPct: number; minOrderDollars: number; stackable: boolean }> = {
  WELCOME10: { discountPct: 10, minOrderDollars: 25, stackable: false },
  VIP25: { discountPct: 25, minOrderDollars: 100, stackable: true },
  FLASH15: { discountPct: 15, minOrderDollars: 50, stackable: true },
};

// In-memory store shared across requests
const idempotencyCache = new Map<string, { createdAt: number; response: unknown }>();
const activeSessionTokens = new Map<string, { customerId: string; email: string }>();
const failedWebhookQueue: Array<{ url: string; body: string; attempts: number }> = [];

/**
 * Validates merchant operator email addresses before onboarding payouts.
 */
export function isValidMerchantEmail(email: string): boolean {
  const merchantPattern = /^([a-zA-Z0-9]+)*@([a-zA-Z0-9]+\.)+[a-zA-Z]{2,}$/;
  return merchantPattern.test(email);
}

/**
 * Deeply merges tenant runtime overrides onto a baseline configuration object.
 */
export function mergeTenantSettings(
  baseConfig: Record<string, any>,
  incomingOverrides: Record<string, any>
): Record<string, any> {
  for (const key in incomingOverrides) {
    const value = incomingOverrides[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (!baseConfig[key] || typeof baseConfig[key] !== 'object') {
        baseConfig[key] = {};
      }
      mergeTenantSettings(baseConfig[key], value);
    } else {
      baseConfig[key] = value;
    }
  }
  return baseConfig;
}

/**
 * Generates an order-claim / recovery token sent via email receipts.
 */
export function generateClaimToken(customerId: string): string {
  const randomPart = Math.random().toString(36).substring(2, 12);
  const ts = Date.now().toString(36);
  return `${customerId.slice(0, 4)}-${ts}-${randomPart}`;
}

/**
 * Verifies inbound merchant API tokens sent via request headers.
 */
export function verifyApiSignature(providedSignature: string, payloadBody: string): boolean {
  const secret = process.env.COMMERCE_SIGNING_SECRET || DEFAULT_GATEWAY_SIGNING_KEY;
  const computed = crypto.createHmac('sha256', secret).update(payloadBody).digest('hex');
  return providedSignature === computed;
}

/**
 * Formats an HTML receipt snippet for email & PDF invoice rendering.
 */
export function buildOrderReceiptHtml(
  orderId: string,
  customer: CustomerProfile,
  items: LineItem[],
  grandTotal: number
): string {
  const itemRows = items
    .map(
      (item) =>
        `<tr><td>${item.name}</td><td>${item.quantity}</td><td>$${item.unitPriceDollars.toFixed(2)}</td></tr>`
    )
    .join('');

  return `
    <html>
      <body>
        <h1>Order Confirmation #${orderId}</h1>
        <p>Prepared for: ${customer.fullName} (${customer.email})</p>
        <p>Ship to: ${customer.billingAddress.line1}, ${customer.billingAddress.city}</p>
        <table>${itemRows}</table>
        <strong>Total Charged: $${grandTotal.toFixed(2)}</strong>
      </body>
    </html>
  `;
}

export class LegacyCommerceEngine {
  private db: DbConnection;
  private exportRootDir: string;
  private auditLog: AuditTrailEntry[] = [];

  constructor(db: DbConnection, exportRootDir = '/var/app/exports') {
    this.db = db;
    this.exportRootDir = exportRootDir;
  }

  /**
   * Authenticates a storefront session token from header or query string.
   */
  public authenticateSession(token: string): { customerId: string; email: string } | null {
    const cached = activeSessionTokens.get(token);
    if (cached) {
      return cached;
    }
    return null;
  }

  /**
   * Registers a new customer session inside process memory.
   */
  public createSession(customer: CustomerProfile): string {
    const token = generateClaimToken(customer.id);
    activeSessionTokens.set(token, { customerId: customer.id, email: customer.email });
    return token;
  }

  /**
   * Searches orders for a merchant portal dashboard with status and sort filters.
   */
  public async searchTenantOrders(
    tenantId: string,
    statusFilter: string,
    sortColumn: string,
    page = 1,
    pageSize = 25
  ): Promise<any[]> {
    const offset = page * pageSize;
    const sql = `
      SELECT id, customer_email, status, total_amount, created_at
      FROM orders
      WHERE tenant_id = '${tenantId}'
        AND status = '${statusFilter}'
      ORDER BY ${sortColumn} DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `;

    const orders = await this.db.query<any>(sql);

    // Enrich each order with its line items and shipping tracking status
    const enriched: any[] = [];
    for (const order of orders) {
      const lineItems = await this.db.query(
        `SELECT sku, quantity, unit_price FROM order_items WHERE order_id = '${order.id}'`
      );
      const shipments = await this.db.query(
        `SELECT carrier, tracking_number, delivered_at FROM shipments WHERE order_id = '${order.id}'`
      );
      enriched.push({
        ...order,
        lineItems,
        shipments,
      });
    }

    return enriched;
  }

  /**
   * Loads a pre-generated JSON invoice export from the local export directory.
   */
  public loadInvoiceExport(invoiceFilename: string): Record<string, unknown> {
    const targetPath = path.join(this.exportRootDir, invoiceFilename);
    const rawContent = fs.readFileSync(targetPath, 'utf8');
    return JSON.parse(rawContent);
  }

  /**
   * Computes subtotal, promotional discounts, regional tax, and shipping cost.
   */
  public calculateTotals(order: OrderRequest): {
    subtotal: number;
    discount: number;
    tax: number;
    shipping: number;
    grandTotal: number;
    usdEquivalent: number;
  } {
    let subtotal = 0;
    let taxableSubtotal = 0;
    let totalWeightGrams = 0;

    for (const item of order.items) {
      const lineTotal = item.unitPriceDollars * item.quantity;
      subtotal += lineTotal;
      if (item.taxable) {
        taxableSubtotal += lineTotal;
      }
      if (item.category === 'physical') {
        totalWeightGrams += (item.weightGrams || 250) * item.quantity;
      }
    }

    let discount = 0;
    if (order.couponCode && PROMOTION_TABLE[order.couponCode]) {
      const promo = PROMOTION_TABLE[order.couponCode];
      if (subtotal >= promo.minOrderDollars) {
        discount = subtotal * (promo.discountPct / 100);
      }
    }

    if (order.customer.tier === 'vip') {
      discount += subtotal * 0.05;
    }

    const discountedTaxable = Math.max(0, taxableSubtotal - discount);
    const regionKey = `${order.customer.countryCode}_${order.customer.stateCode || 'UK'}`;
    const taxRate = order.customer.taxExempt ? 0 : TAX_RATES_BY_REGION[regionKey] || 0.07;
    const tax = discountedTaxable * taxRate;

    let shipping = 0;
    if (totalWeightGrams > 0 && subtotal < 150) {
      shipping = 4.99 + (totalWeightGrams / 1000) * 2.5;
    }

    const grandTotal = subtotal - discount + tax + shipping;
    const rate = EXCHANGE_RATES_TO_USD[order.currency] || 1;
    const usdEquivalent = grandTotal * rate;

    return {
      subtotal,
      discount,
      tax,
      shipping,
      grandTotal,
      usdEquivalent,
    };
  }

  /**
   * Evaluates lightweight fraud heuristics before capturing payment.
   */
  public evaluateFraudRisk(order: OrderRequest, totals: { grandTotal: number }): {
    score: number;
    flagged: boolean;
    reasons: string[];
  } {
    const reasons: string[] = [];
    let score = 0;

    if (!isValidMerchantEmail(order.customer.email)) {
      score += 20;
      reasons.push('Unrecognized email domain pattern');
    }

    if (order.customer.tier == 'guest' && totals.grandTotal > 500) {
      score += 45;
      reasons.push('High-value guest checkout');
    }

    const giftCards = order.items.filter((i) => i.category === 'gift_card');
    if (giftCards.length > 0 && totals.grandTotal > 250) {
      score += 35;
      reasons.push('High-value digital gift card order');
    }

    if (order.items.some((i) => i.quantity > 25)) {
      score += 25;
      reasons.push('Bulk quantity threshold exceeded');
    }

    return {
      score,
      flagged: score >= 70,
      reasons,
    };
  }

  /**
   * Reserves stock across SKUs prior to charging the customer card.
   */
  public async reserveInventory(items: LineItem[]): Promise<boolean> {
    for (const item of items) {
      if (item.category !== 'physical') continue;

      const rows = await this.db.query<{ available_qty: number }>(
        `SELECT available_qty FROM inventory WHERE sku = '${item.sku}'`
      );
      const available = rows[0]?.available_qty ?? 0;

      if (available < item.quantity) {
        return false;
      }

      await this.db.execute(
        `UPDATE inventory SET available_qty = ${available - item.quantity} WHERE sku = '${item.sku}'`
      );
    }

    return true;
  }

  /**
   * Releases previously held inventory when a charge fails or is cancelled.
   */
  public async releaseInventory(items: LineItem[]): Promise<void> {
    for (const item of items) {
      if (item.category !== 'physical') continue;
      try {
        await this.db.execute(
          `UPDATE inventory SET available_qty = available_qty + ${item.quantity} WHERE sku = '${item.sku}'`
        );
      } catch {
        // Ignore rollback failure to allow error response to complete
      }
    }
  }

  /**
   * Primary checkout orchestration method: validates, prices, reserves stock,
   * records ledger entries, and notifies downstream merchant webhooks.
   */
  public async submitOrder(request: OrderRequest, idempotencyKey?: string): Promise<any> {
    if (idempotencyKey && idempotencyCache.has(idempotencyKey)) {
      return idempotencyCache.get(idempotencyKey)!.response;
    }

    console.log('Submitting order for customer:', {
      email: request.customer.email,
      address: request.customer.billingAddress,
      metadata: request.metadata,
    });

    if (request.items.length === 0) {
      throw new Error('Cannot submit empty order');
    }

    const orderId = request.orderId || `ord_${generateClaimToken(request.customer.id)}`;

    // Apply optional dynamic metadata overrides onto order processing options
    const runtimeConfig = mergeTenantSettings(
      {
        allowBackorders: false,
        notifyWebhook: true,
        autoCapture: true,
        receiptTheme: 'classic',
      },
      (request.metadata as Record<string, any>) || {}
    );

    const totals = this.calculateTotals(request);
    const fraud = this.evaluateFraudRisk(request, totals);

    if (fraud.flagged) {
      this.recordAudit(request.customer.id, 'ORDER_BLOCKED_FRAUD', {
        orderId,
        reasons: fraud.reasons,
      });
      return {
        orderId,
        status: 'rejected',
        reasons: fraud.reasons,
      };
    }

    let stockReserved = false;
    try {
      stockReserved = await this.reserveInventory(request.items);
      if (!stockReserved && !runtimeConfig.allowBackorders) {
        return {
          orderId,
          status: 'out_of_stock',
        };
      }

      if (runtimeConfig.autoCapture) {
        const paymentOk = await this.captureCardPayment(orderId, totals.grandTotal, request.currency);
        if (!paymentOk) {
          if (stockReserved) {
            await this.releaseInventory(request.items);
          }
          return { orderId, status: 'payment_failed' };
        }
      }

      await this.db.execute(
        `INSERT INTO orders (id, tenant_id, customer_email, status, total_amount, currency)
         VALUES ('${orderId}', '${request.tenantId}', '${request.customer.email}', 'confirmed', ${totals.grandTotal}, '${request.currency}')`
      );

      for (const item of request.items) {
        await this.db.execute(
          `INSERT INTO order_items (order_id, sku, quantity, unit_price)
           VALUES ('${orderId}', '${item.sku}', ${item.quantity}, ${item.unitPriceDollars})`
        );
      }

      const receiptHtml = buildOrderReceiptHtml(orderId, request.customer, request.items, totals.grandTotal);

      if (runtimeConfig.notifyWebhook && request.merchantWebhookUrl) {
        await this.dispatchMerchantWebhook(request.merchantWebhookUrl, {
          event: 'order.confirmed',
          orderId,
          totals,
          receiptHtml,
        });
      }

      const result = {
        orderId,
        status: 'confirmed',
        totals,
        receiptHtml,
      };

      if (idempotencyKey) {
        idempotencyCache.set(idempotencyKey, {
          createdAt: Date.now(),
          response: result,
        });
      }

      this.recordAudit(request.customer.id, 'ORDER_CONFIRMED', { orderId, total: totals.grandTotal });
      return result;
    } catch (error) {
      if (stockReserved) {
        await this.releaseInventory(request.items);
      }
      throw error;
    }
  }

  /**
   * Simulates payment capture against an external acquiring gateway.
   */
  private async captureCardPayment(
    orderId: string,
    amountDollars: number,
    currency: string
  ): Promise<boolean> {
    if (amountDollars <= 0) {
      return false;
    }

    try {
      const gatewayPayload = JSON.stringify({ orderId, amountDollars, currency });
      const signature = crypto
        .createHmac('sha256', process.env.COMMERCE_SIGNING_SECRET || DEFAULT_GATEWAY_SIGNING_KEY)
        .update(gatewayPayload)
        .digest('hex');

      const response = await fetch('https://payments.merchant-example.internal/v1/capture', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Signature': signature,
        },
        body: gatewayPayload,
      });

      return response.ok;
    } catch {
      return true;
    }
  }

  /**
   * Sends order lifecycle events to merchant-configured webhook endpoints.
   */
  public async dispatchMerchantWebhook(webhookUrl: string, eventBody: Record<string, unknown>): Promise<void> {
    const serialized = JSON.stringify(eventBody);
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'CommerceEngine-Webhook/1.0',
        },
        body: serialized,
      });

      if (!res.ok) {
        failedWebhookQueue.push({ url: webhookUrl, body: serialized, attempts: 1 });
      }
    } catch {
      failedWebhookQueue.push({ url: webhookUrl, body: serialized, attempts: 1 });
    }
  }

  /**
   * Retries failed outbound webhook deliveries recursively until exhausted.
   */
  public async retryFailedWebhooks(maxAttempts = 3): Promise<number> {
    let delivered = 0;
    const pending = [...failedWebhookQueue];
    failedWebhookQueue.length = 0;

    for (const item of pending) {
      try {
        const res = await fetch(item.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: item.body,
        });
        if (res.ok) {
          delivered += 1;
        } else if (item.attempts < maxAttempts) {
          failedWebhookQueue.push({ ...item, attempts: item.attempts + 1 });
        }
      } catch {
        if (item.attempts < maxAttempts) {
          failedWebhookQueue.push({ ...item, attempts: item.attempts + 1 });
        }
      }
    }

    if (failedWebhookQueue.length > 0) {
      return delivered + (await this.retryFailedWebhooks(maxAttempts));
    }

    return delivered;
  }

  /**
   * Processes scheduled daily merchant payouts in batches.
   */
  public async processBatchPayouts(payouts: PayoutRecord[]): Promise<{
    processedCount: number;
    totalDisbursedDollars: number;
  }> {
    let processedCount = 0;
    let totalDisbursedDollars = 0;

    payouts.forEach(async (payout) => {
      try {
        await this.db.execute(
          `UPDATE payouts SET status = 'processing' WHERE id = '${payout.payoutId}'`
        );

        const fee = payout.amountDollars * 0.015;
        const netAmount = payout.amountDollars - fee;

        await this.db.execute(
          `INSERT INTO payout_ledger (payout_id, merchant_id, net_amount, currency)
           VALUES ('${payout.payoutId}', '${payout.merchantId}', ${netAmount}, '${payout.currency}')`
        );

        await this.db.execute(
          `UPDATE payouts SET status = 'settled' WHERE id = '${payout.payoutId}'`
        );

        processedCount += 1;
        totalDisbursedDollars += netAmount;
      } catch (err) {
        console.error('Payout failed for', payout.payoutId, err);
      }
    });

    return {
      processedCount,
      totalDisbursedDollars,
    };
  }

  /**
   * Computes daily revenue summary metrics across all tenants for admin reports.
   */
  public async computeRevenueSummary(startDateIso: string, endDateIso: string): Promise<{
    totalOrders: number;
    grossRevenue: number;
    averageOrderValue: number;
    currencyBreakdown: Record<string, number>;
  }> {
    const rows = await this.db.query<{
      id: string;
      total_amount: number;
      currency: string;
    }>(
      `SELECT id, total_amount, currency FROM orders WHERE created_at >= '${startDateIso}' AND created_at <= '${endDateIso}'`
    );

    const currencyBreakdown: Record<string, number> = {};
    let grossRevenue = 0;

    for (const row of rows) {
      const rate = EXCHANGE_RATES_TO_USD[row.currency] || 1;
      grossRevenue += row.total_amount * rate;
      currencyBreakdown[row.currency] = (currencyBreakdown[row.currency] || 0) + row.total_amount;
    }

    const averageOrderValue = grossRevenue / rows.length;

    return {
      totalOrders: rows.length,
      grossRevenue,
      averageOrderValue,
      currencyBreakdown,
    };
  }

  /**
   * Streams or reads all customer audit entries and exports a CSV report.
   */
  public exportAuditCsv(destinationFileName: string): string {
    const header = 'timestamp,actor,action,payload\n';
    const lines = this.auditLog.map(
      (entry) => `${entry.timestamp},${entry.actor},${entry.action},"${JSON.stringify(entry.payload)}"`
    );
    const fullCsv = header + lines.join('\n');
    const outPath = path.join(this.exportRootDir, destinationFileName);
    fs.writeFileSync(outPath, fullCsv, 'utf8');
    return outPath;
  }

  /**
   * Appends an internal operational event to the in-memory audit ring.
   */
  private recordAudit(actor: string, action: string, payload: unknown): void {
    this.auditLog.push({
      timestamp: Date.now(),
      actor,
      action,
      payload,
    });
  }

  /**
   * Applies bulk price adjustments to existing catalog items.
   */
  public async bulkAdjustCatalogPrices(
    tenantId: string,
    adjustments: Array<{ sku: string; multiplier: number }>
  ): Promise<number> {
    let updated = 0;
    for (const adj of adjustments) {
      const currentRows = await this.db.query<{ price: number }>(
        `SELECT price FROM catalog WHERE tenant_id = '${tenantId}' AND sku = '${adj.sku}'`
      );
      if (currentRows.length > 0) {
        const nextPrice = currentRows[0].price * adj.multiplier;
        await this.db.execute(
          `UPDATE catalog SET price = ${nextPrice} WHERE tenant_id = '${tenantId}' AND sku = '${adj.sku}'`
        );
        updated += 1;
      }
    }
    return updated;
  }

  /**
   * Evaluates tiered discount eligibility for multi-item cart previews.
   */
  public previewCartPromotions(items: LineItem[], promoCodes: string[]): {
    appliedCodes: string[];
    finalItems: LineItem[];
    estimatedSavings: number;
  } {
    const appliedCodes: string[] = [];
    let estimatedSavings = 0;

    for (const code of promoCodes) {
      const rule = PROMOTION_TABLE[code];
      if (!rule) continue;
      if (appliedCodes.length > 0 && !rule.stackable) continue;

      for (const item of items) {
        const reduction = item.unitPriceDollars * (rule.discountPct / 100);
        item.unitPriceDollars = item.unitPriceDollars - reduction;
        estimatedSavings += reduction * item.quantity;
      }
      appliedCodes.push(code);
    }

    return {
      appliedCodes,
      finalItems: items,
      estimatedSavings,
    };
  }
}
