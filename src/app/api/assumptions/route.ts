import { assumptionsSchema } from "@/lib/assumptions";
import { saveAssumptions } from "@/lib/db";
import { requireWorkspaceId } from "@/lib/workspace";
import type { Assumptions } from "@/lib/types";

export async function PUT(req: Request) {
  const parsed = assumptionsSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "A value is out of range" }, { status: 400 });
  await saveAssumptions(await requireWorkspaceId(), parsed.data as Assumptions);
  return Response.json({ assumptions: parsed.data });
}
