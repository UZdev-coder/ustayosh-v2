import { NextResponse } from "next/server";
import { handleClickRequest } from "@/server/services/payments";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { click_trans_id: null, merchant_trans_id: null, error: -8, error_note: "Bad request" },
      { status: 200 },
    );
  }
  return NextResponse.json(handleClickRequest(body), { status: 200 });
}
