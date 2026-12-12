import type { Metadata } from "next";
import "./globals.css";

import { AppShell } from "@/components/shell/AppShell";
import { PersonaProvider } from "@/lib/persona-context";

export const metadata: Metadata = {
  title: "Cohabs Cascade",
  description: "Cohabs vacancy attribution command center",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <PersonaProvider>
          <AppShell>{children}</AppShell>
        </PersonaProvider>
      </body>
    </html>
  );
}
