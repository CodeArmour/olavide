import { z } from "zod";
import { prisma } from "./prisma";

export const notificationMemberSchema = z
  .object({ memberId: z.string().min(1).max(16) })
  .strict();

export async function listNotifications(memberId: string) {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { memberId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
    prisma.notification.count({ where: { memberId, read: false } }),
  ]);
  return { notifications, unreadCount };
}

export async function markNotificationRead(id: string, memberId: string) {
  // The persona is a demo identity, but one recipient still must not mark
  // another recipient's notification as read.
  const result = await prisma.notification.updateMany({
    where: { id, memberId },
    data: { read: true },
  });
  return result.count > 0;
}
