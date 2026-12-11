# Olavide — Cohabs-Aligned Web Design System

Status: working source of truth
Last updated: 2026-12-11
Reference: [cohabs.com](https://cohabs.com/)

Read this file before designing or implementing any Olavide page. It defines the shared visual direction, reusable tokens, component rules, responsive behavior, accessibility baseline, and demo-page structure.

## 1. Direction

Olavide should feel like a natural Cohabs digital product, not an unrelated hackathon dashboard.

The selected approach is a **faithful brand extension**:

- Keep Cohabs' warm, human, editorial personality.
- Use Cohabs-derived colors, typography behavior, pill buttons, spacious layouts, photography, and playful emphasis.
- Make product screens calmer and more functional than the marketing homepage.
- Let member stories and business outcomes lead; technology should support the story rather than dominate it.

Approaches considered:

1. **Faithful brand extension — selected.** Best balance between brand connection and usable application UI.
2. **Pixel-perfect marketing-site clone — rejected.** The marketing layout is too spacious and cinematic for data-heavy workflows.
3. **Generic SaaS dashboard — rejected.** Efficient, but visually disconnected from Cohabs and weaker for the hackathon pitch.

## 2. Brand DNA

The experience should feel:

- Human before technical.
- Warm, optimistic, and social.
- Editorial rather than corporate.
- Premium without feeling exclusive or cold.
- Playful in emphasis, disciplined in layout.
- Spacious on landing pages, moderately dense inside the product.

Core visual motif: **bold dark typography + one italic pink phrase + warm photography + yellow action**.

Avoid:

- Generic blue SaaS dashboards.
- Neon AI gradients, glowing robots, circuit imagery, or “magic” sparkles everywhere.
- Heavy glassmorphism and excessive shadows.
- More than one primary call to action per screen.
- Dense walls of cards with no narrative hierarchy.
- Emoji as interface icons.

## 3. Source References

Visual decisions were derived from the live Cohabs homepage at desktop and mobile widths on 2026-12-11.

- Main brand and marketing reference: <https://cohabs.com/>
- Community voice and event language: <https://cohabs.com/community>
- Product and member-service context: <https://cohabs.com/faq>

The live site is the visual source of truth. If this file conflicts with a later official Cohabs brand asset or token file, use the official source and update this document.

## 4. Color System

### Brand colors

| Token | Hex | Use |
|---|---:|---|
| `cohabs.ink` | `#16182D` | Primary text, dark buttons, navigation, dark panels |
| `cohabs.white` | `#FFFFFF` | Main canvas, text on dark surfaces |
| `cohabs.sand` | `#FBF8F3` | Warm card and section background |
| `cohabs.yellow` | `#FFDF70` | Primary CTA and selected highlights |
| `cohabs.yellowHover` | `#E6C553` | Primary CTA hover/pressed state |
| `cohabs.pink` | `#F3B1C5` | Editorial emphasis, decorative badges, chart accent |
| `cohabs.blue` | `#1565D8` | Links, focus rings, informational states |
| `cohabs.blueSoft` | `#4A8DAF` | Secondary chart/data accent |
| `cohabs.goldSoft` | `#E0C2A0` | Warm supporting accent |
| `neutral.10` | `#E8E8EA` | Dividers and subtle borders |
| `neutral.20` | `#D0D1D5` | Stronger borders and disabled controls |
| `neutral.40` | `#A2A3AB` | Placeholder and disabled text |
| `neutral.70` | `#5C5E6C` | Secondary body text |
| `neutral.90` | `#2E3042` | Strong secondary text |

### Product-only semantic additions

These are functional Olavide additions, not extracted Cohabs brand colors:

| Token | Hex | Use |
|---|---:|---|
| `semantic.success` | `#18794E` | Confirmed, healthy, completed |
| `semantic.warning` | `#8A6100` | Attention required |
| `semantic.danger` | `#B42318` | Destructive or critical state |
| `semantic.info` | `#1565D8` | Informational state and focus |

Rules:

- Use `cohabs.ink` for normal text on white, sand, yellow, and pink.
- Do not use yellow or pink for small text on white.
- Never communicate status using color alone; pair it with an icon and label.
- Use white and sand as the main surfaces. Reserve dark panels for emphasis.
- Do not introduce gradients unless a later official Cohabs asset requires one.

### CSS starter tokens

```css
:root {
  --color-ink: #16182d;
  --color-white: #ffffff;
  --color-sand: #fbf8f3;
  --color-yellow: #ffdf70;
  --color-yellow-hover: #e6c553;
  --color-pink: #f3b1c5;
  --color-blue: #1565d8;
  --color-blue-soft: #4a8daf;
  --color-gold-soft: #e0c2a0;
  --color-border: #e8e8ea;
  --color-muted: #5c5e6c;
  --color-success: #18794e;
  --color-warning: #8a6100;
  --color-danger: #b42318;

  --radius-control: 12px;
  --radius-card: 16px;
  --radius-pill: 9999px;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;
  --space-20: 80px;
  --space-36: 144px;

  --shadow-focus: 0 0 0 3px rgb(21 101 216 / 25%);
}
```

## 5. Typography

The live Cohabs site uses **Vulf Sans** for display text and **Manrope** for body/interface text.

### Font policy

- Use Vulf Sans only if Cohabs or the organizers provide a licensed font asset.
- Safe hackathon fallback:
  - Main display words: `Manrope`, weight 700.
  - Italic editorial emphasis: `Fraunces`, weight 500 italic.
  - Body and interface: `Manrope`, weights 400–700.
- Never silently download or redistribute proprietary font files.

```css
--font-body: "Manrope", ui-sans-serif, system-ui, sans-serif;
--font-display: "Vulf Sans", "Manrope", ui-sans-serif, system-ui, sans-serif;
--font-editorial: "Vulf Sans", "Fraunces", Georgia, serif;
```

### Type scale

| Role | Desktop | Mobile | Weight / line-height |
|---|---|---|---|
| Hero | `88px` | `48px` | 500–700 / `1.0` |
| Section display | `64px` | `38–40px` | 500–700 / `1.15` |
| Page title | `40–48px` | `32–36px` | 600–700 / `1.15` |
| Card title | `20–24px` | `20px` | 600 / `1.35` |
| Body large | `18px` | `18px` | 400 / `1.55` |
| Body | `16px` | `16px` | 400 / `1.5` |
| Label | `14px` | `14px` | 600 / `1.4` |
| Microcopy | `12px` | `12px` | 500 / `1.4` |

Use the italic display face for one short phrase only. It is an accent, not a body style.

## 6. Layout and Responsive Behavior

### Page frame

- Desktop content maximum: approximately `1312px` within a `1440px` viewport.
- Desktop horizontal padding: `64px`.
- Tablet horizontal padding: `32px`.
- Mobile horizontal padding: `24px`.
- Desktop section spacing: `80–144px` for narrative pages; `48–64px` for product pages.
- Mobile section spacing: `48–64px`.
- Standard grid: 12 columns desktop, 6 tablet, 1–2 mobile.
- Standard gap: `24px`; compact product gap: `16px`.

Required test widths: `375px`, `768px`, `1024px`, and `1440px`.

### Public/demo pages

- Full-bleed photographic or video hero.
- Dark overlay strong enough for white text contrast.
- Left-aligned display headline.
- One pink italic phrase.
- One yellow primary CTA.
- Generous whitespace and asymmetric editorial sections.

### Product pages

- White or sand canvas.
- Sticky top navigation with Cohabs mark, page name, and one primary action.
- Prefer a top-level tab bar over a heavy sidebar.
- Introduce a sidebar only for an operations workspace with more than five persistent sections.
- Use white or sand cards with `16px` radius and little or no shadow.
- Keep the primary task above the fold at common laptop sizes.

### Mobile

- Collapse navigation to logo, primary action, and menu button.
- Stack split layouts into one column.
- Make the primary CTA full-width or content-width with at least a `44px` touch height.
- Use drawers or bottom sheets for secondary actions and filters.
- No horizontal scrolling for page content.

## 7. Core Components

### Brand header

- White Cohabs wordmark in a small pill on dark/photo backgrounds.
- Dark wordmark on white/sand backgrounds.
- Desktop navigation uses short text links and a translucent pill CTA.
- Mobile header keeps only the mark, primary CTA, and menu icon.

### Buttons

Primary:

- Yellow background, ink text.
- Pill radius.
- `16px / 600` text.
- Approximately `48px` minimum height.
- Horizontal padding `32–40px`.

Secondary:

- Ink background, white text.
- Same pill shape.

Tertiary:

- Text or lightly outlined button.
- Do not compete with the primary action.

All buttons need visible hover, pressed, disabled, loading, and keyboard-focus states.

### Cards and panels

- Radius: `16px`.
- Background: white or sand.
- Border: optional `1px solid #E8E8EA`.
- Default shadow: none.
- Internal padding: `24px`; `32px` for narrative cards; `16px` on narrow mobile cards.
- Cards should group one decision or one story, not arbitrary content fragments.

### Recommendation card

Use for a selected member, room, event, maintenance action, or suggested connection:

- Clear title and one-sentence reason.
- Human-readable “why this matches” evidence.
- One primary action and at most one secondary action.
- Optional warm accent chip; never show an unexplained AI score.

### KPI and evidence block

- Small label, large value, short interpretation.
- Place the interpretation next to the number.
- Include units and time period.
- Use color only as a secondary signal.

### Filters and tabs

- Use pill-style segmented controls for 2–5 options.
- Use dropdowns or drawers for larger sets.
- Selected state must differ by more than color alone.
- Preserve filters in the URL when practical.

### Forms

- Persistent labels above fields; placeholders are examples, not labels.
- Minimum control height: `48px`.
- Radius: `12px`.
- Error text appears next to the field and explains how to recover.
- Group related inputs and reveal advanced choices progressively.

### Icons

- Use Lucide or another single outline icon family.
- Default stroke: `1.75–2px`.
- Pair unfamiliar icons with text.
- Icon-only controls require accessible labels and `44×44px` targets.
- Never use emoji as interface icons.

### Charts

- Preferred series order: ink, yellow, pink, blue, gold.
- Add labels, tooltips, and a legend.
- Do not rely on red/green or color alone.
- Avoid 3D charts and decorative gauges.
- Use a chart only when it communicates a comparison or trend faster than a number and sentence.

## 8. Imagery

- Favor candid, warm photography of shared homes, meals, events, and real human interaction.
- Use natural light, lived-in spaces, and diverse groups without corporate posing.
- Avoid generic office stock photos and stereotypical AI imagery.
- Use Cohabs-owned imagery only when the hackathon terms or organizers permit it.
- Do not hotlink production assets.
- If no licensed photography is available, use a generated or royalty-free warm interior image and label it as illustrative.
- Never expose real member data, exact protected addresses, or private photographs.

## 9. Motion

- Motion should communicate hierarchy or state, not decorate every surface.
- Hover/focus transitions: `150–200ms`.
- Drawers, modals, and view changes: `200–300ms`.
- Cohabs-style scroll reveal: up to `350ms`, small fade/translate only.
- Animate `opacity` and `transform`; avoid animating layout dimensions.
- Do not use overshoot motion in dense data tables.
- Respect `prefers-reduced-motion` and provide an immediate state change.

## 10. Voice and Copy

Write like a warm host who is also operationally clear.

Use:

- Short sentences.
- Sentence case.
- Specific outcomes.
- Human explanations: “Why this match works.”
- Friendly recovery: “We could not load this yet. Try again.”
- Member-centered language: “people,” “members,” “housemates,” and “community.”

Avoid:

- “Leverage AI,” “revolutionary,” “synergy,” and other pitch jargon.
- Exposing model names, confidence percentages, embeddings, or technical scores to members.
- Overpromising certainty from synthetic data.
- Cute copy in critical, privacy, payment, or safety moments.

## 11. Accessibility Baseline

Every implementation must include:

- WCAG AA text contrast: `4.5:1` for normal text and `3:1` for large text.
- Visible keyboard focus.
- Complete keyboard operation for navigation, dialogs, forms, and tabs.
- Semantic headings in order.
- Labels and descriptions for controls.
- Alternative text for meaningful imagery.
- At least `44×44px` touch targets with `8px` spacing.
- Loading, success, empty, and error states announced to assistive technology where appropriate.
- Reduced-motion support.
- Zoom and responsive reflow without clipped content.
- Status communication that does not depend on color alone.

## 12. Recommended Hackathon Page Story

Whatever idea is selected, the demo should follow this sequence:

1. **Promise:** one bold outcome in a Cohabs-style hero.
2. **Member problem:** show one specific human situation.
3. **Live workflow:** let the judge complete the product's main task.
4. **Explanation:** show why the recommendation or action was produced.
5. **Impact:** connect the result to member and business KPIs.
6. **Ready to ship:** show privacy guardrails, integration points, and the next implementation step.

Do not begin with a dashboard. Begin with a person and a moment; reveal the dashboard only when it proves the outcome.

## 13. Definition of Done

Before a UI is considered ready:

- [ ] It uses the tokens in this document instead of unrelated raw colors.
- [ ] It feels recognizably Cohabs without copying the marketing site section-for-section.
- [ ] The primary task and CTA are obvious within five seconds.
- [ ] The key member benefit appears before technical explanation.
- [ ] Desktop and mobile layouts have been visually checked.
- [ ] All interactive controls have hover, focus, active, loading, disabled, and error states where relevant.
- [ ] Keyboard navigation works.
- [ ] Text contrast passes WCAG AA.
- [ ] No real member data or protected addresses are present.
- [ ] No proprietary font or image is redistributed without permission.
- [ ] The final demo visibly supports impact, innovation, execution, feasibility, and storytelling.

## 14. Open Decisions

Update this document after the team selects the product concept:

- Final product name and one-line promise.
- Primary user: member, applicant, Community Manager, or operations team.
- Exact routes and navigation.
- Required charts and operational states.
- Approved logo, font, and photography assets.
- Chosen frontend stack and component library.

Until then, this master design system applies to every concept and page.
