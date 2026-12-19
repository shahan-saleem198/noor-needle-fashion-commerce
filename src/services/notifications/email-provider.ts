import { z } from "zod";

export const TRANSACTIONAL_EMAIL_TEMPLATES = [
  "order_confirmation",
  "payment_confirmation",
  "payment_failure",
  "password_reset",
  "vendor_new_order",
] as const;
export type TransactionalEmailTemplate = (typeof TRANSACTIONAL_EMAIL_TEMPLATES)[number];

export interface TransactionalEmailMessage {
  template: TransactionalEmailTemplate;
  to: string;
  subject: string;
  storeName: string;
  orderNumber?: string;
  amountFormatted?: string;
  receiptPath?: string;
  reason?: string;
  resetUrl?: string;
}

/**
 * Transactional email provider boundary for orders, payments, vendor alerts,
 * and password notifications. Null indicates no SMTP/email provider is
 * configured in this environment.
 */
export interface EmailNotificationAdapter {
  readonly providerId: string;
  sendOrderConfirmation(input: {
    to: string;
    storeName: string;
    orderNumber: string;
    receiptUrl: string;
  }): Promise<{ messageId: string }>;
  sendTransactionalEmail?(message: TransactionalEmailMessage): Promise<{ messageId: string }>;
}

/** Intentionally null until a verified email transport provider is integrated. */
export const configuredEmailProvider: EmailNotificationAdapter | null = null;

export const AUTH_EMAIL_DELEGATION_NOTE =
  "Authentication confirmation and password recovery emails are delegated natively to Supabase Auth unless a custom SMTP/transactional provider is configured.";

const emailRecipientSchema = z.string().trim().email("Invalid recipient email address").max(254);

export type EmailDispatchResult =
  | {
      sent: true;
      configured: true;
      providerId: string;
      template: TransactionalEmailTemplate;
      messageId: string;
    }
  | {
      sent: false;
      configured: boolean;
      template: TransactionalEmailTemplate;
      reason: string;
    };

export function getEmailNotificationStatus(
  provider: EmailNotificationAdapter | null = configuredEmailProvider,
): { configured: boolean; label: string; description: string } {
  if (provider) {
    return {
      configured: true,
      label: `Configured (${provider.providerId})`,
      description: "Transactional order and payment notifications are active.",
    };
  }
  return {
    configured: false,
    label: "Email notifications not configured",
    description:
      "Transactional email delivery is not configured in this environment. Save or bookmark your order receipt link below.",
  };
}

/**
 * Dispatches transactional notifications strictly through an active EmailNotificationAdapter.
 * Never claims an email was sent when no provider is configured or when delivery fails.
 */
export class TransactionalEmailService {
  private static async sendMessage(
    message: TransactionalEmailMessage,
    provider: EmailNotificationAdapter | null = configuredEmailProvider,
  ): Promise<EmailDispatchResult> {
    const parsedEmail = emailRecipientSchema.safeParse(message.to);
    if (!parsedEmail.success) {
      return {
        sent: false,
        configured: Boolean(provider),
        template: message.template,
        reason: "Recipient email address is invalid.",
      };
    }

    if (!provider) {
      return {
        sent: false,
        configured: false,
        template: message.template,
        reason: "Email notifications are not configured in this environment.",
      };
    }

    try {
      let response: { messageId: string };
      if (provider.sendTransactionalEmail) {
        response = await provider.sendTransactionalEmail({
          ...message,
          to: parsedEmail.data,
        });
      } else if (message.template === "order_confirmation" && message.orderNumber) {
        response = await provider.sendOrderConfirmation({
          to: parsedEmail.data,
          storeName: message.storeName,
          orderNumber: message.orderNumber,
          receiptUrl: message.receiptPath ?? "/",
        });
      } else {
        return {
          sent: false,
          configured: true,
          template: message.template,
          reason: `Configured email adapter (${provider.providerId}) does not implement template ${message.template}.`,
        };
      }

      if (!response?.messageId) {
        return {
          sent: false,
          configured: true,
          template: message.template,
          reason: "Email provider returned an empty confirmation message ID.",
        };
      }

      return {
        sent: true,
        configured: true,
        providerId: provider.providerId,
        template: message.template,
        messageId: response.messageId,
      };
    } catch {
      return {
        sent: false,
        configured: true,
        template: message.template,
        reason: "Email delivery failed at provider boundary.",
      };
    }
  }

  static sendOrderConfirmation(
    input: { to: string; storeName: string; orderNumber: string; receiptPath: string },
    provider: EmailNotificationAdapter | null = configuredEmailProvider,
  ): Promise<EmailDispatchResult> {
    return this.sendMessage(
      {
        template: "order_confirmation",
        to: input.to,
        storeName: input.storeName,
        orderNumber: input.orderNumber,
        receiptPath: input.receiptPath,
        subject: `${input.storeName} · Order request ${input.orderNumber}`,
      },
      provider,
    );
  }

  static sendPaymentConfirmation(
    input: {
      to: string;
      storeName: string;
      orderNumber: string;
      amountFormatted: string;
      receiptPath: string;
    },
    provider: EmailNotificationAdapter | null = configuredEmailProvider,
  ): Promise<EmailDispatchResult> {
    return this.sendMessage(
      {
        template: "payment_confirmation",
        to: input.to,
        storeName: input.storeName,
        orderNumber: input.orderNumber,
        amountFormatted: input.amountFormatted,
        receiptPath: input.receiptPath,
        subject: `${input.storeName} · Payment verified for ${input.orderNumber}`,
      },
      provider,
    );
  }

  static sendPaymentFailure(
    input: {
      to: string;
      storeName: string;
      orderNumber: string;
      reason: string;
      receiptPath: string;
    },
    provider: EmailNotificationAdapter | null = configuredEmailProvider,
  ): Promise<EmailDispatchResult> {
    return this.sendMessage(
      {
        template: "payment_failure",
        to: input.to,
        storeName: input.storeName,
        orderNumber: input.orderNumber,
        reason: input.reason,
        receiptPath: input.receiptPath,
        subject: `${input.storeName} · Action needed on payment for ${input.orderNumber}`,
      },
      provider,
    );
  }

  static sendPasswordResetNotice(
    input: { to: string; resetUrl: string; storeName?: string },
    provider: EmailNotificationAdapter | null = configuredEmailProvider,
  ): Promise<EmailDispatchResult> {
    return this.sendMessage(
      {
        template: "password_reset",
        to: input.to,
        storeName: input.storeName ?? "SHAHCART",
        resetUrl: input.resetUrl,
        subject: "SHAHCART · Password reset instructions",
      },
      provider,
    );
  }

  static sendVendorNewOrderAlert(
    input: { to: string; storeName: string; orderNumber: string; amountFormatted: string },
    provider: EmailNotificationAdapter | null = configuredEmailProvider,
  ): Promise<EmailDispatchResult> {
    return this.sendMessage(
      {
        template: "vendor_new_order",
        to: input.to,
        storeName: input.storeName,
        orderNumber: input.orderNumber,
        amountFormatted: input.amountFormatted,
        subject: `${input.storeName} · New verified order ${input.orderNumber}`,
      },
      provider,
    );
  }
}
