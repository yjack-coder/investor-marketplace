import { z } from "zod";
import { listingExists, loadShortlist, pickListing, removeListing, saveListing, unpickListing } from "@/lib/db";
import { requireWorkspaceId } from "@/lib/workspace";

const body = z.object({
  listingId: z.string().min(1).max(40),
  action: z.enum(["save", "remove", "pick", "unpick"]),
});

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const { listingId, action } = parsed.data;
  if (!(await listingExists(listingId))) return Response.json({ error: "Unknown listing" }, { status: 404 });

  const ws = await requireWorkspaceId();
  if (action === "save") await saveListing(ws, listingId);
  if (action === "remove") await removeListing(ws, listingId);
  if (action === "unpick") await unpickListing(ws, listingId);
  if (action === "pick" && !(await pickListing(ws, listingId)))
    return Response.json({ error: "You already have 3 picks. Drop one first.", saved: await loadShortlist(ws) }, { status: 409 });
  return Response.json({ saved: await loadShortlist(ws) });
}
