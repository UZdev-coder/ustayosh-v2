import { cookies } from "next/headers";
import type { MeDTO } from "@/lib/dto";
import { SESSION_COOKIE } from "./security";
import { resolveSessionUser } from "./services/auth";
import { toMeDTO } from "./services/serialize";

/**
 * Resolve the currently signed-in user for Server Components.
 * Returns null when there is no cookie, the token is stale/revoked, or the
 * sessionVersion no longer matches.
 */
export async function getViewer(): Promise<MeDTO | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const user = resolveSessionUser(token);
  return user ? toMeDTO(user) : null;
}
