"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

import { ConnectionStatus, type ConnectionState } from "@/components/shell/ConnectionStatus";
import { NotificationButton } from "@/components/shell/NotificationButton";
import { PersonaSwitcher } from "@/components/shell/PersonaSwitcher";
import { ResetDemoButton } from "@/components/shell/ResetDemoButton";
import { usePersona } from "@/lib/persona-context";

type NavItem = { label: string; href: string; short: string };
type NavGroup = { label: string; items: readonly NavItem[] };

const navGroups: readonly NavGroup[] = [
  { label: "Workspace", items: [
    { label: "Overview", href: "/ops", short: "01" },
    { label: "House Dibs", href: "/house-dibs", short: "02" },
    { label: "Live Market", href: "/market", short: "03" },
  ] },
  { label: "Member workflows", items: [
    { label: "Give Notice", href: "/notice", short: "04" },
    { label: "Member Hub", href: "/member", short: "05" },
    { label: "Transfer review", href: "/transfers", short: "06" },
    { label: "Find a home", href: "/apply", short: "07" },
  ] },
];

function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === href : pathname.startsWith(href);
}

export function AppShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const { reloadPersonas, selectedPersona, isLoading } = usePersona();
  const canViewEmployeePages = !isLoading && selectedPersona.kind === "ops";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [demoRevision, setDemoRevision] = useState(0);
  const [connectionState, setConnectionState] = useState<ConnectionState>("checking");
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then(async (response) => {
        const payload = (await response.json()) as { database?: string };
        if (active) setConnectionState(response.ok && payload.database === "connected" ? "connected" : "offline");
      })
      .catch(() => {
        if (active) setConnectionState("offline");
      });
    return () => { active = false; };
  }, []);

  const closeMobileNav = useCallback((restoreFocus = false) => {
    setMobileOpen(false);
    if (restoreFocus) requestAnimationFrame(() => menuButtonRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    // Wait one frame so visibility: visible is flushed before focusing inside the drawer.
    const frame = requestAnimationFrame(() => closeButtonRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobileNav(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, closeMobileNav]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <aside id="primary-sidebar" className={`app-sidebar${mobileOpen ? " app-sidebar--open" : ""}`} aria-label="Primary navigation">
        <div className="sidebar-brand-row">
          <Link className="sidebar-brand" href="/" onClick={() => closeMobileNav()}>
            <span className="sidebar-brand__mark" aria-hidden="true">C</span>
            <span className="sidebar-brand__words"><span>COHABS</span><strong>CASCADE</strong></span>
          </Link>
          <button ref={closeButtonRef} className="mobile-close" type="button" onClick={() => closeMobileNav(true)} aria-label="Close navigation">×</button>
        </div>
        <div className="sidebar-context"><span className="sidebar-context__label">Demo workspace</span><span className="sidebar-context__value">Madrid / Olavide 12</span></div>
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          {navGroups.map((group) => <div className="nav-group" key={group.label}>
            <p className="nav-group__label">{group.label}</p>
            {group.items.filter((item) => !["/ops", "/transfers"].includes(item.href) || canViewEmployeePages).map((item) => {
              const active = isActivePath(pathname, item.href);
              return <a className={`nav-item${active ? " nav-item--active" : ""}`} href={item.href} key={item.href} aria-current={active ? "page" : undefined} onClick={() => closeMobileNav()}>
                <span className="nav-item__short" aria-hidden="true">{item.short}</span><span>{item.label}</span>
              </a>;
            })}
          </div>)}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-persona">
            <span className="sidebar-persona__avatar" aria-hidden="true">{selectedPersona.label.slice(0, 2).toUpperCase()}</span>
            <span><span className="sidebar-persona__label">Current persona</span><strong>{selectedPersona.label}</strong></span>
          </div>
          <ResetDemoButton onReset={async () => {
            await reloadPersonas();
            // Reset changes server data without changing the route or persona.
            // Remount workflow views so their cached signed/notice state clears.
            setDemoRevision(value => value + 1);
          }} />
        </div>
      </aside>
      {mobileOpen && <button className="sidebar-scrim" type="button" onClick={() => closeMobileNav(true)} aria-label="Close navigation" />}
      <div className="app-main">
        <header className="topbar">
          <div className="topbar__leading">
            <button ref={menuButtonRef} className="mobile-menu" type="button" aria-expanded={mobileOpen} aria-controls="primary-sidebar" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><span /><span /><span /></button>
            <div className="breadcrumb" aria-label="Breadcrumb"><span>Olavide</span><span aria-hidden="true">/</span><strong>{pathname === "/" ? "Overview" : pathname.slice(1).replaceAll("-", " ")}</strong></div>
          </div>
          <div className="topbar__actions"><ConnectionStatus state={connectionState} /><NotificationButton key={demoRevision} /><PersonaSwitcher /></div>
        </header>
        <main id="main-content" tabIndex={-1} className="app-content" key={demoRevision}>{children}</main>
      </div>
    </div>
  );
}
