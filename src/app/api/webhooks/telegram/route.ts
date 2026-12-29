import { NextResponse } from "next/server";
import { handleTelegramUpdate, verifyTelegramSecret } from "@/server/services/payments";

export async function POST(request: Request) {
  if (!verifyTelegramSecret(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  // Telegram only needs a 200 ack; any reply text is delivered by the bot worker.
  const result = handleTelegramUpdate(body);
  return NextResponse.json({ ok: result.ok });
}
