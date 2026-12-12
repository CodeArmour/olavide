"use client";
import { usePersona } from "@/lib/persona-context";
import { NotificationInbox } from "./NotificationInbox";

export function NotificationButton() {
  const { selectedPersona } = usePersona();
  return (
    <NotificationInbox
      key={selectedPersona.id}
      memberId={selectedPersona.memberId}
      newcomer={selectedPersona.kind === "newcomer"}
    />
  );
}
