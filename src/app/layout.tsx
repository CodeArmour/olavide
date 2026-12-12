import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cohabs Cascade",
  description: "Cohabs vacancy attribution command center",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
