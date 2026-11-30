import { prisma } from "./prisma";
import { guestSlug, slugify, randomSuffix } from "./slug";

export type NewGuest = { name: string; phone?: string | null; note?: string | null };

/** Buat tamu baru dengan slug unik di dalam satu undangan. */
export async function createGuest(invitationId: string, data: NewGuest) {
  let slug = guestSlug(data.name);
  for (let i = 0; i < 5; i++) {
    const exists = await prisma.guest.findFirst({ where: { invitationId, slug } });
    if (!exists) break;
    slug = `${slugify(data.name)}-${randomSuffix(6)}`;
  }

  return prisma.guest.create({
    data: {
      invitationId,
      name: data.name,
      phone: data.phone || null,
      note: data.note || null,
      slug,
    },
  });
}

/** Link personal tamu, format sama dengan tombol salin di /admin/tamu. */
export function guestLink(origin: string, invitationSlug: string, guestSlugValue: string): string {
  const base = origin.replace(/\/+$/, "");
  return `${base}/${invitationSlug}?to=${encodeURIComponent(guestSlugValue)}`;
}
