import "server-only";

export type WebhookAcquisitionResult =
  | "acquired"
  | "duplicate_processing"
  | "duplicate_completed";

export interface WebhookEventStore {
  readonly isPersistentAcrossInstances: boolean;
  tryAcquire(providerId: string, eventId: string): Promise<WebhookAcquisitionResult>;
  markCompleted(providerId: string, eventId: string): Promise<void>;
  release(providerId: string, eventId: string): Promise<void>;
}

export const PERSISTENT_WEBHOOK_DEDUP_CAPABILITY = {
  persistentStoreConfigured: false,
  blockedBy: "missing payment_webhook_events table in migrations 0001–0007",
  reason:
    "Cross-instance webhook event replay storage requires an approved migration adding a durable unique (provider_id, event_id) ledger table. Single-instance deduplication, signature timestamp window validation, and row-level optimistic payment_reference guards remain enforced.",
} as const;

const MAX_IN_PROCESS_KEYS = 5000;

/**
 * Process-local webhook event idempotency store.
 * Guards against immediate in-process duplicate deliveries while keeping missing
 * cross-instance database persistence explicitly documented.
 */
export class InProcessWebhookEventStore implements WebhookEventStore {
  public readonly isPersistentAcrossInstances = false;
  private readonly events = new Map<string, "processing" | "completed">();

  private keyFor(providerId: string, eventId: string): string {
    return `${providerId.trim().toLowerCase()}:${eventId.trim()}`;
  }

  async tryAcquire(providerId: string, eventId: string): Promise<WebhookAcquisitionResult> {
    const key = this.keyFor(providerId, eventId);
    const existing = this.events.get(key);
    if (existing === "completed") {
      return "duplicate_completed";
    }
    if (existing === "processing") {
      return "duplicate_processing";
    }

    if (this.events.size >= MAX_IN_PROCESS_KEYS) {
      const oldestKey = this.events.keys().next().value;
      if (oldestKey) {
        this.events.delete(oldestKey);
      }
    }

    this.events.set(key, "processing");
    return "acquired";
  }

  async markCompleted(providerId: string, eventId: string): Promise<void> {
    const key = this.keyFor(providerId, eventId);
    this.events.set(key, "completed");
  }

  async release(providerId: string, eventId: string): Promise<void> {
    const key = this.keyFor(providerId, eventId);
    if (this.events.get(key) === "processing") {
      this.events.delete(key);
    }
  }
}

export const defaultWebhookEventStore: WebhookEventStore = new InProcessWebhookEventStore();
