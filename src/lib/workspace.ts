import { cookies } from "next/headers";
import { ensureWorkspace } from "./db";

const COOKIE = "workspace";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** For pages. Reading never creates a workspace, so bots and one-time visits leave no rows. */
export async function readWorkspaceId(): Promise<string | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  return value && UUID.test(value) ? value : null;
}

/** For writes. Creates the workspace on the first save. */
export async function requireWorkspaceId(): Promise<string> {
  const existing = await readWorkspaceId();
  const id = existing ?? crypto.randomUUID();
  await ensureWorkspace(id);
  if (!existing) {
    (await cookies()).set(COOKIE, id, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
      path: "/", maxAge: 60 * 60 * 24 * 365,
    });
  }
  return id;
}
