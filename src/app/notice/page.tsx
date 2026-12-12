"use client";
import { NoticeForm } from "@/components/member/NoticeForm";
import { usePersona } from "@/lib/persona-context";
export default function NoticePage() {
  const { selectedPersona } = usePersona();
  return (
    <section className="member-page">
      <header className="member-page-header">
        <div>
          <p className="eyebrow">MEMBER HUB / GIVE NOTICE</p>
          <h1>Your next chapter.</h1>
          <p className="member-page-header__lede">
            Keep the community. Find a home that fits what comes next.
          </p>
        </div>
        <div className="member-page-header__meta">
          <span>Viewing as</span>
          <strong>{selectedPersona.label}</strong>
        </div>
      </header>
      {selectedPersona.kind === "member" ? (
        <NoticeForm
          key={selectedPersona.id}
          memberId={selectedPersona.memberId}
        />
      ) : (
        <div className="member-state">
          <h2>Select a current resident.</h2>
          <p>Choose Ines or Chiara from the persona selector to give notice.</p>
        </div>
      )}
    </section>
  );
}
