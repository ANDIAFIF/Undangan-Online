import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getInvitation } from "@/lib/invitation";
import { createGuest, guestLink } from "@/lib/guests";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Dipanggil oleh bot WhatsApp (folder wa-bot/). Dilindungi BOT_TOKEN, bukan sesi admin.
const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama wajib diisi")
    .max(60, "Nama terlalu panjang")
    .regex(/[\p{L}\p{N}]/u, "Nama tidak valid"),
  phone: z.string().trim().regex(/^\d{6,20}$/).optional().nullable(),
});

function digest(v: string) {
  return createHash("sha256").update(v).digest();
}

function authorized(req: NextRequest): boolean {
  const expected = process.env.BOT_TOKEN;
  if (!expected || expected.length < 32) return false;
  const given = req.headers.get("x-bot-token") || "";
  return timingSafeEqual(digest(given), digest(expected));
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin) return NextResponse.json({ error: "NEXT_PUBLIC_SITE_URL belum diatur" }, { status: 500 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Data tidak valid" }, { status: 400 });
  }
  const name = parsed.data.name.replace(/\s+/g, " ");
  const phone = parsed.data.phone || null;

  const inv = await getInvitation();
  if (!inv) return NextResponse.json({ error: "Undangan belum ada" }, { status: 400 });

  // Pengirim yang sama minta nama yang sama lagi -> pakai tamu lama, jangan duplikat.
  const existing = phone
    ? await prisma.guest.findFirst({
        where: { invitationId: inv.id, phone, name: { equals: name, mode: "insensitive" } },
      })
    : null;

  const guest = existing ?? (await createGuest(inv.id, { name, phone, note: "via WhatsApp bot" }));

  return NextResponse.json({
    ok: true,
    existing: Boolean(existing),
    name: guest.name,
    link: guestLink(origin, inv.slug, guest.slug),
  });
}
