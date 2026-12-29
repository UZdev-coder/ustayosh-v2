import { NextResponse } from "next/server";
import { handlePaymeRequest } from "@/server/services/payments";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: "1.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 200 },
    );
  }
  const response = handlePaymeRequest(body, request.headers.get("authorization"));
  return NextResponse.json(response, { status: 200 });
}
