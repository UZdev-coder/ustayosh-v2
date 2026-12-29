/*
 * External payment / bot webhook services.
 *
 * These are the ONLY entry points besides tRPC. Route handlers stay thin and
 * delegate all logic here. Provider secrets are read from env; when a secret
 * is not configured the handlers run in an explicit mock mode for local demos.
 */

import { createHash } from "node:crypto";
import { z } from "zod";
import { AppError } from "../errors";
import { getStore, type MemoryStore } from "../store";

/* -------------------------------------------------------------------------- */
/* Telegram Bot webhook                                                       */
/* -------------------------------------------------------------------------- */

const telegramUpdateSchema = z.object({
  update_id: z.number().int(),
  message: z
    .object({
      chat: z.object({ id: z.number() }),
      text: z.string().optional(),
    })
    .optional(),
});

export function handleTelegramUpdate(raw: unknown): { ok: true; reply?: string } {
  const parsed = telegramUpdateSchema.safeParse(raw);
  if (!parsed.success) return { ok: true };
  const text = parsed.data.message?.text?.trim() ?? "";
  if (text.startsWith("/start")) {
    return {
      ok: true,
      reply: "UstaYosh - ish top yoki ko'nikma almash. Ilovani ochish uchun tugmani bosing.",
    };
  }
  return { ok: true };
}

export function verifyTelegramSecret(headerValue: string | null): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expected) return true; // mock mode
  return headerValue === expected;
}

/* -------------------------------------------------------------------------- */
/* Payme JSON-RPC                                                             */
/* -------------------------------------------------------------------------- */

export interface PaymeRpcResponse {
  jsonrpc: "1.0";
  id: unknown;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
}

const paymeRequestSchema = z.object({
  id: z.union([z.number(), z.string()]).optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).default({}),
});

export function verifyPaymeAuth(authorizationHeader: string | null): boolean {
  const secret = process.env.PAYME_SECRET_KEY;
  if (!secret) return true; // mock mode
  if (!authorizationHeader?.startsWith("Basic ")) return false;
  const decoded = Buffer.from(authorizationHeader.slice(6), "base64").toString("utf8");
  return decoded === `Paycom:${secret}`;
}

function paymeError(id: unknown, code: number, message: string): PaymeRpcResponse {
  return { jsonrpc: "1.0", id, error: { code, message } };
}

export function handlePaymeRequest(
  raw: unknown,
  authorizationHeader: string | null,
  store: MemoryStore = getStore(),
): PaymeRpcResponse {
  const parsed = paymeRequestSchema.safeParse(raw);
  if (!parsed.success) return paymeError(null, -32700, "Parse error");
  const { id = null, method, params } = parsed.data;

  if (!verifyPaymeAuth(authorizationHeader)) {
    return paymeError(id, -32504, "Insufficient privilege");
  }

  const accountOrderId =
    typeof (params.account as Record<string, unknown> | undefined)?.order_id === "string"
      ? ((params.account as Record<string, unknown>).order_id as string)
      : null;
  const amount = typeof params.amount === "number" ? params.amount : null;

  const findOrder = () => (accountOrderId ? store.getOrder(accountOrderId) : null);

  switch (method) {
    case "CheckPerformTransaction": {
      const order = findOrder();
      if (!order) return paymeError(id, -31050, "Order not found");
      if (amount === null || amount !== order.amountTiyin) {
        return paymeError(id, -31001, "Invalid amount");
      }
      if (order.status !== "FUNDED" && order.status !== "IN_PROGRESS") {
        return paymeError(id, -31008, "Order cannot be paid");
      }
      return { jsonrpc: "1.0", id, result: { allow: true } };
    }
    case "CreateTransaction": {
      const order = findOrder();
      if (!order) return paymeError(id, -31050, "Order not found");
      if (amount === null || amount !== order.amountTiyin) {
        return paymeError(id, -31001, "Invalid amount");
      }
      return {
        jsonrpc: "1.0",
        id,
        result: {
          create_time: typeof params.time === "number" ? params.time : Date.now(),
          transaction: typeof params.id === "string" ? params.id : String(params.id ?? ""),
          state: 1,
        },
      };
    }
    case "PerformTransaction": {
      return {
        jsonrpc: "1.0",
        id,
        result: {
          perform_time: Date.now(),
          transaction: typeof params.id === "string" ? params.id : String(params.id ?? ""),
          state: 2,
        },
      };
    }
    case "CancelTransaction": {
      return {
        jsonrpc: "1.0",
        id,
        result: {
          cancel_time: Date.now(),
          transaction: typeof params.id === "string" ? params.id : String(params.id ?? ""),
          state: -1,
        },
      };
    }
    case "GetStatement": {
      return { jsonrpc: "1.0", id, result: { transactions: [] } };
    }
    default:
      return paymeError(id, -32601, "Method not found");
  }
}

/* -------------------------------------------------------------------------- */
/* Click SHOP API                                                             */
/* -------------------------------------------------------------------------- */

export interface ClickResponse {
  click_trans_id: string | number | null;
  merchant_trans_id: string | null;
  merchant_prepare_id?: string | null;
  error: number;
  error_note: string;
}

const clickRequestSchema = z.object({
  click_trans_id: z.union([z.string(), z.number()]),
  service_id: z.union([z.string(), z.number()]),
  click_paydoc_id: z.union([z.string(), z.number()]).optional(),
  merchant_trans_id: z.string().min(1),
  amount: z.union([z.string(), z.number()]),
  action: z.union([z.string(), z.number()]),
  sign_time: z.string().optional(),
  sign_string: z.string().optional(),
});

export function handleClickRequest(
  raw: unknown,
  store: MemoryStore = getStore(),
): ClickResponse {
  const parsed = clickRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return { click_trans_id: null, merchant_trans_id: null, error: -8, error_note: "Bad request" };
  }
  const data = parsed.data;
  const order = store.getOrder(data.merchant_trans_id);
  if (!order) {
    return {
      click_trans_id: data.click_trans_id,
      merchant_trans_id: data.merchant_trans_id,
      error: -5,
      error_note: "Order not found",
    };
  }

  const secret = process.env.CLICK_SECRET_KEY;
  if (secret && data.sign_string) {
    const action = String(data.action);
    const signSource = `${data.click_trans_id}${data.service_id}${secret}${data.merchant_trans_id}${data.amount}${action}${data.sign_time ?? ""}`;
    const expected = createHash("md5").update(signSource).digest("hex");
    if (expected !== data.sign_string.toLowerCase()) {
      return {
        click_trans_id: data.click_trans_id,
        merchant_trans_id: data.merchant_trans_id,
        error: -1,
        error_note: "Invalid sign",
      };
    }
  }

  const amountTiyin = Math.round(Number(data.amount) * 100);
  if (!Number.isFinite(amountTiyin) || amountTiyin !== order.amountTiyin) {
    return {
      click_trans_id: data.click_trans_id,
      merchant_trans_id: data.merchant_trans_id,
      error: -2,
      error_note: "Invalid amount",
    };
  }

  return {
    click_trans_id: data.click_trans_id,
    merchant_trans_id: data.merchant_trans_id,
    merchant_prepare_id: order.id,
    error: 0,
    error_note: "Success",
  };
}

export function ensureAppError(error: unknown): AppError | null {
  return error instanceof AppError ? error : null;
}
