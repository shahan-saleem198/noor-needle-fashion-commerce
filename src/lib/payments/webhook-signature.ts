import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "@/domain/common/errors";

export const DEFAULT_WEBHOOK_TOLERANCE_SECONDS = 300;

export interface ParsedWebhookSignatureHeader {
  timestamp: number;
  signatures: string[];
}

/**
 * Parses a timestamped HMAC header (`t=<unix_seconds>,v1=<hex_digest>`).
 */
export function parseWebhookSignatureHeader(headerValue: string | null): ParsedWebhookSignatureHeader {
  if (!headerValue || !headerValue.trim()) {
    throw new AppError("UNAUTHORIZED", "Missing webhook signature header");
  }

  let timestamp: number | null = null;
  const signatures: string[] = [];

  for (const segment of headerValue.split(",")) {
    const [rawKey, rawVal] = segment.split("=", 2);
    const key = rawKey?.trim();
    const val = rawVal?.trim();
    if (!key || !val) continue;

    if (key === "t") {
      if (!/^\d{9,12}$/.test(val)) {
        throw new AppError("UNAUTHORIZED", "Malformed webhook timestamp");
      }
      timestamp = Number.parseInt(val, 10);
    } else if (key === "v1") {
      if (/^[0-9a-f]{64}$/i.test(val)) {
        signatures.push(val.toLowerCase());
      }
    }
  }

  if (timestamp === null || signatures.length === 0) {
    throw new AppError("UNAUTHORIZED", "Malformed webhook signature header");
  }

  return { timestamp, signatures };
}

/**
 * Computes an HMAC-SHA256 signature over `${timestamp}.${rawBody}`.
 */
export function computeWebhookSignatureDigest(
  rawBody: string,
  secret: string,
  timestampSeconds: number,
): string {
  if (!secret) {
    throw new Error("Webhook signing secret must not be empty");
  }
  return createHmac("sha256", secret)
    .update(`${timestampSeconds}.${rawBody}`, "utf8")
    .digest("hex");
}

export function buildSignedWebhookHeader(
  rawBody: string,
  secret: string,
  timestampSeconds: number,
): string {
  const digest = computeWebhookSignatureDigest(rawBody, secret, timestampSeconds);
  return `t=${timestampSeconds},v1=${digest}`;
}

/**
 * Verifies an HMAC-SHA256 webhook signature with timestamp replay protection
 * and constant-time digest comparison (`crypto.timingSafeEqual`).
 */
export function verifyHmacWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  secret: string | undefined;
  nowSeconds?: number;
  toleranceSeconds?: number;
}): { timestamp: number } {
  const secret = params.secret?.trim();
  if (!secret) {
    throw new AppError(
      "INTERNAL_ERROR",
      "Payment webhook verification secret is not configured",
      503,
    );
  }

  const parsed = parseWebhookSignatureHeader(params.signatureHeader);
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = params.toleranceSeconds ?? DEFAULT_WEBHOOK_TOLERANCE_SECONDS;

  if (Math.abs(now - parsed.timestamp) > tolerance) {
    throw new AppError("UNAUTHORIZED", "Webhook signature timestamp is outside the allowed window");
  }

  const expectedHex = computeWebhookSignatureDigest(params.rawBody, secret, parsed.timestamp);
  const expectedBuf = Buffer.from(expectedHex, "hex");

  const matched = parsed.signatures.some((candidateHex) => {
    const candidateBuf = Buffer.from(candidateHex, "hex");
    if (candidateBuf.length !== expectedBuf.length) {
      return false;
    }
    return timingSafeEqual(candidateBuf, expectedBuf);
  });

  if (!matched) {
    throw new AppError("UNAUTHORIZED", "Invalid webhook signature");
  }

  return { timestamp: parsed.timestamp };
}
