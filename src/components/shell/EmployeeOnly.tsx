"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { usePersona } from "@/lib/persona-context";

export function EmployeeOnly({ children }: Readonly<{ children: ReactNode }>) {
  const { selectedPersona, isLoading } = usePersona();
  const router = useRouter();
  const destination = selectedPersona.kind === "newcomer" ? "/apply" : "/member";

  useEffect(() => {
    if (!isLoading && selectedPersona.kind !== "ops") {
      router.replace(destination);
    }
  }, [destination, isLoading, router, selectedPersona.kind]);

  // Restore the saved demo persona before mounting employee data queries.
  // Switching away from Ops immediately unmounts the protected workspace.
  if (isLoading || selectedPersona.kind !== "ops") {
    return <p role="status">Opening your workspace…</p>;
  }
  return children;
}
