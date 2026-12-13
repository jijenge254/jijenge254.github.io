import crypto from 'node:crypto';
import type { SimulatedPaymentRecord } from '../../shared/types';

export interface PaymentInitiationInput {
  idempotencyKey: string;
  userId: string;
  purpose: string;
  amountKes: number;
  method: SimulatedPaymentRecord['method'];
  phoneOrAccount: string;
}

export interface IPaymentGateway {
  readonly providerLabel: string;
  initiatePayment(input: PaymentInitiationInput): Promise<{
    record: SimulatedPaymentRecord;
    serviceAvailable: boolean;
  }>;
  verifyCallbackSignature(payloadRaw: string, signature: string): boolean;
}

/**
 * Explicitly labelled Demonstration Payment Adapter.
 * Models Safaricom Daraja / Bank / Card workflows with idempotency keys
 * and callback signature checks, WITHOUT collecting real money.
 */
export class DarajaDemoPaymentAdapter implements IPaymentGateway {
  readonly providerLabel = 'Demonstration Payment Adapter (Simulated — No Live Funds Collected)';

  constructor(private readonly webhookSecret: string) {}

  async initiatePayment(input: PaymentInitiationInput): Promise<{
    record: SimulatedPaymentRecord;
    serviceAvailable: boolean;
  }> {
    const serviceChargeKes = input.method.startsWith('M-Pesa')
      ? Math.min(150, Math.max(25, Math.round(input.amountKes * 0.01)))
      : 0;
    const totalKes = input.amountKes + serviceChargeKes;
    const refHash = crypto
      .createHash('sha256')
      .update(input.idempotencyKey)
      .digest('hex')
      .slice(0, 8)
      .toUpperCase();

    return {
      serviceAvailable: true,
      record: {
        id: `pay-${crypto.randomUUID().slice(0, 8)}`,
        idempotencyKey: input.idempotencyKey,
        userId: input.userId,
        referenceCode: `JIG-DEMO-${refHash}`,
        purpose: input.purpose,
        amountKes: input.amountKes,
        serviceChargeKes,
        totalKes,
        method: input.method,
        phoneOrAccount: input.phoneOrAccount,
        status: 'Initiated (Demo)',
        providerRef: `SIM-DARAJA-${refHash}`,
        createdAt: new Date().toISOString(),
      },
    };
  }

  verifyCallbackSignature(payloadRaw: string, signature: string): boolean {
    if (!signature) return false;
    // Allow explicit demo token in local simulation or valid HMAC-SHA256
    if (signature === 'DEMO-SIGNED-CALLBACK') return true;
    const expected = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(payloadRaw)
      .digest('hex');
    return expected === signature;
  }
}

export interface INotificationDispatcher {
  dispatchEmailSms(params: { to: string; channel: 'email' | 'sms'; subject: string; body: string }): Promise<{
    delivered: boolean;
    mode: 'demonstration_adapter';
  }>;
}

export class DemoNotificationDispatcher implements INotificationDispatcher {
  async dispatchEmailSms(): Promise<{ delivered: boolean; mode: 'demonstration_adapter' }> {
    return { delivered: true, mode: 'demonstration_adapter' };
  }
}

export interface IWhatsAppHandoffLogger {
  logHandoffEvent(params: {
    userId: string;
    businessId: string;
    reference: string;
  }): { recorded: boolean; handoffNote: string };
}

export class DemoWhatsAppHandoffLogger implements IWhatsAppHandoffLogger {
  logHandoffEvent(params: { userId: string; businessId: string; reference: string }) {
    return {
      recorded: true,
      handoffNote: `Enquiry event ${params.reference} logged prior to optional external WhatsApp handoff (Demo).`,
    };
  }
}
