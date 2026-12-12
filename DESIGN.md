# Olavide — Cohabs Hackathon Portal Design System

Status: working source of truth
Last updated: 2026-12-12
Primary reference: [Cohabs Hackathon portal](https://hackathon.cohabs.com/me)
Technical companion: [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md)

Read this file before designing or implementing any Olavide page. It replaces the earlier marketing-site direction. The application should now feel like a product inside the Cohabs Hackathon portal: operational, high-contrast, square-edged, fast to scan, and intentionally minimal.

## 1. Direction

The selected direction is a **portal-native Cohabs extension**.

Olavide should look as if it belongs beside the Hackathon Home, Challenges, Scoring, Chat, Team, and Deliverables screens. Reuse the portal's visual grammar without copying its event-specific content or pretending the product is an official Cohabs service.

Core principles:

- Use black, white, warm linen, and electric yellow as the dominant palette.
- Prefer bordered regions and spacing over rounded cards and shadows.
- Use Satoshi-style sans-serif text for reading and Geist Mono-style text for operational labels.
- Keep headings uppercase, compact, and direct.
- Present status, timing, evidence, and next actions visibly.
- Make dense information feel structured through rules, grids, and alignment.
- Keep interactions fast and obvious; ornament is secondary.

The target feeling is **warm operational brutalism**: strict grids and square controls softened by warm neutral surfaces and a playful yellow accent.

Avoid:

- The previous pink editorial phrase, pill buttons, photographic hero, and large marketing typography.
- Rounded SaaS cards, floating glass panels, soft blue dashboards, and gradient backgrounds.
- Decorative shadows on normal panels.
- Oversized empty landing-page space before the main task.
- AI imagery, “magic” sparkles, unexplained scores, or technical model language.
- Copying Hackathon countdowns, standings, challenge content, or team content unless the feature truly requires them.

## 2. Source Evidence

This system was derived from the authenticated Cohabs Hackathon Home screen on 2026-12-12.

Observed desktop viewport: 1718 × 1296.

Observed mobile viewport: 390 × 844.

Verified visual traits:

- A 256px-class desktop sidebar with warm linen background.
- White application canvas with 24px desktop content padding.
- Square panels separated by 1px warm-gray rules.
- No normal card radius and almost no elevation.
- Satoshi for body/interface text.
- Geist Mono for headings, labels, counters, timestamps, and operational values.
- Electric yellow for selected navigation, highlight panels, badges, and attention.
- Desktop cards arranged in strict grids.
- Mobile sidebar hidden; a compact top bar remains.
- Mobile content stacks vertically with 16px page padding.
- Schedule tiles collapse to a two-column mobile grid.

If this document conflicts with a later official Cohabs design asset or instruction, use the official source and update this file.

## 3. Design Tokens

### Primary colors

| Token | Hex | Use |
|---|---:|---|
| portal.black | #000000 | Primary text, strong borders, active indicators, dark controls |
| portal.white | #FFFFFF | Main canvas and panel background |
| portal.accent | #FEFF77 | Active navigation, highlighted panels, selected badges, primary attention |
| portal.linen | #FAF0E6 | Sidebar, muted sections, operational hero background |
| portal.cream | #FCF6F0 | Alternate warm surface |
| portal.border | #E5DED8 | Default rules, dividers, inactive control borders |
| portal.muted | #6F6A63 | Secondary labels and explanatory text |

### Semantic and supporting colors

| Token | Hex | Use |
|---|---:|---|
| semantic.success | #0B7D4B | Connected, complete, healthy |
| semantic.successStrong | #11AB68 | Positive chart or member accent |
| semantic.info | #2A52C9 | Information and keyboard focus when black is unsuitable |
| semantic.warning | #8A5B00 | Warning text |
| semantic.danger | #C4452A | Destructive or critical state |
| brand.red | #EB6343 | Supporting data series |
| brand.amber | #D2A04E | Supporting data series |
| brand.blueSoft | #BFD5FF | Avatar or data accent |
| brand.purple | #9E8BEA | Avatar or data accent |

Color rules:

- Black on white, linen, cream, and yellow is the default contrast pair.
- Use yellow for emphasis, not for long reading surfaces.
- Use semantic colors only when the meaning is explicit in text or iconography.
- Never rely on color alone for status.
- Do not introduce gradients.
- Do not use transparency as the main separator between panels.

### CSS starter tokens

~~~css
:root {
  --color-black: #000;
  --color-white: #fff;
  --color-accent: #feff77;
  --color-linen: #faf0e6;
  --color-cream: #fcf6f0;
  --color-border: #e5ded8;
  --color-muted: #6f6a63;

  --color-success: #0b7d4b;
  --color-success-strong: #11ab68;
  --color-info: #2a52c9;
  --color-warning: #8a5b00;
  --color-danger: #c4452a;
  --color-red: #eb6343;
  --color-amber: #d2a04e;
  --color-blue-soft: #bfd5ff;
  --color-purple: #9e8bea;

  --font-sans: "Satoshi", Inter, ui-sans-serif, system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, "SFMono-Regular", Consolas, monospace;

  --radius-control: 0;
  --radius-surface: 0;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;

  --border-default: 1px solid var(--color-border);
  --border-strong: 1px solid var(--color-black);
  --focus-ring: 0 0 0 3px rgb(42 82 201 / 25%);
  --elevation-popup: 0 12px 32px -12px rgb(0 0 0 / 28%);
  --elevation-modal: 0 24px 64px -20px rgb(0 0 0 / 40%);

  --transition-fast: 150ms cubic-bezier(0.4, 0, 0.2, 1);
}
~~~

## 4. Typography

### Font policy

The portal uses:

- **Satoshi** for body text, navigation, buttons, and readable interface content.
- **Geist Mono** for headings, labels, timestamps, counters, statuses, and compact operational metadata.

Use Satoshi only when the team has a licensed or organizer-provided font asset. Otherwise use Inter as the body fallback. Geist Mono may be loaded from an approved package or replaced by a system monospace fallback.

Do not copy or hotlink font files from the live portal.

~~~css
body {
  font-family: var(--font-sans);
  color: var(--color-black);
  background: var(--color-white);
}

h1,
h2,
h3,
.eyebrow,
.metric,
.timestamp,
.status-label {
  font-family: var(--font-mono);
}
~~~

### Type scale

| Role | Desktop | Mobile | Style |
|---|---:|---:|---|
| Countdown / hero metric | 72px | 48px | Mono, 700, line-height 0.95 |
| Highlight title | 30px | 24px | Mono, 700, uppercase, line-height 1.15 |
| Page title | 20px | 20px | Mono, 700, uppercase |
| Panel title | 11–12px | 11–12px | Mono, 600, uppercase, 0.04em tracking |
| Body | 16px | 16px | Sans, 400, line-height 1.5 |
| Compact body / navigation | 14px | 14px | Sans, 400–600 |
| Operational metadata | 10–12px | 10–12px | Mono, 400–600, uppercase when useful |

Rules:

- Uppercase is for headings, short labels, state, and navigation groups, not paragraphs.
- Use sentence case for descriptions, form labels, and actions.
- Use tabular numerals for time, ranks, quantities, percentages, and KPIs.
- Keep large metrics tight and their units directly below or beside them.
- Use muted text sparingly; body copy must remain comfortably readable.

## 5. Layout

### Desktop application shell

- Persistent left sidebar: approximately 256px wide.
- Main column fills the remaining width.
- Top utility bar: approximately 60px high with breadcrumb and one contextual control.
- Main content padding: 24px.
- Default content gap: 16px.
- Major section gap: 24px.
- Panels align to a shared grid and use borders instead of shadows.
- Full-width content is allowed; do not constrain operational screens to a marketing-page maximum width.

Recommended grid:

~~~css
.app-shell {
  display: grid;
  grid-template-columns: 256px minmax(0, 1fr);
  min-height: 100dvh;
}

.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 16px;
}
~~~

For the primary dashboard:

- Main workflow or evidence panel: 8–9 columns.
- Highlighted next action: 3–4 columns.
- Supporting panels: three equal columns where the content permits.
- Do not force equal heights when it harms reading or form usability.

### Sidebar

- Warm linen background.
- Black logo/mark area at the top.
- Navigation group labels use muted mono uppercase text.
- Navigation links are approximately 14px.
- Active item uses yellow background and a black left rule or icon.
- Account summary and time-sensitive status remain near the bottom.
- Sidebar icons are simple 16–20px outline icons.

### Mobile

At widths below 768px:

- Hide the persistent sidebar.
- Keep a compact top utility bar with menu toggle, breadcrumb/title, and at most one contextual control.
- Use 16px main padding.
- Stack primary and supporting panels in one column.
- Convert long schedule strips to a two-column grid.
- Keep horizontal timelines scrollable only when compression would destroy meaning; show a visible scroll affordance.
- Do not shrink body text below 14px.
- Inputs and buttons must remain at least 44px high.
- Sticky chat/form composers may pin to the bottom only when they do not cover content.

Required visual checks: 390px, 768px, 1024px, and 1440px.

## 6. Surfaces and Borders

### Standard panel

- White background.
- 1px solid #E5DED8.
- 0px radius.
- No shadow.
- 16–24px internal padding.
- Mono uppercase eyebrow at the top when context is needed.

### Warm operational panel

Use for the primary workflow, recommendation explanation, or core evidence:

- Linen or cream background.
- 1px solid #E5DED8.
- No radius or shadow.
- Strong metric, status, or task at the top.
- Description and evidence aligned in a grid rather than scattered cards.

### Yellow highlight panel

Use for exactly one priority item per screen:

- Yellow background.
- Black border.
- Black text.
- One clear action, state, or urgent insight.
- Avoid putting a second yellow panel directly beside it.

### Overlay surfaces

Dropdowns, popovers, and modals may use elevation:

- Popup: 0 12px 32px -12px rgb(0 0 0 / 28%).
- Modal: 0 24px 64px -20px rgb(0 0 0 / 40%).
- Normal cards must remain flat.

## 7. Core Components

### Navigation item

- Square, compact row.
- Icon, text label, optional right-aligned counter.
- Active background: yellow.
- Hover background: cream.
- Focus: visible black outline with offset.
- Counters use a black square with white mono text.

### Status badge

- Rectangular, not pill-shaped.
- 1px strong border.
- 10–12px mono label.
- May include a small square status marker.
- Example: green square plus Connected.

### Buttons

Primary:

- Black background and white text, or yellow background and black text when it is the screen's singular emphasized action.
- Square corners.
- 1px black border.
- Minimum height 44px.
- 14px / 600 text.

Secondary:

- White or transparent background.
- Black border and black text.

Tertiary:

- Underlined text link with directional arrow when navigation is the action.

States:

- Hover: invert black/white or shift yellow to cream while preserving contrast.
- Pressed: translate down 1px or use an inset rule; no soft shadow.
- Disabled: border and text muted, no pointer affordance.
- Loading: preserve button width and show an accessible text label.
- Focus: 2px black outline with 2px offset, or the approved blue focus ring.

### Inputs

- Square corners.
- 1px black border for active entry; warm-gray border when inactive.
- Minimum height 44px.
- 12px horizontal padding.
- Persistent label above fields.
- Placeholder text is never the only label.
- Error and recovery message appear directly below the field.

### Tabs

- Text tabs on a shared bottom rule.
- Active tab uses a black underline and darker weight.
- No pill container.
- Keyboard arrow navigation is required for true tab widgets.

### Ranked or actionable list row

- 1px warm-gray border.
- 8px 12px padding.
- Rank or icon in a square black-bordered cell.
- Primary label left aligned.
- Quantity/action right aligned in mono or bold sans.
- Chevron only when the entire row opens details.

### Avatar marker

- Square, not circular.
- Initials in mono or compact sans.
- Use the approved accent sequence: yellow, light blue, purple, green.
- Always provide the full name in adjacent text or an accessible label.

### Metric block

- Small mono label.
- Large tabular value.
- Units and period adjacent.
- One sentence explaining why the value matters.
- Never show a number without context.

### Timeline and schedule

- Use strict rules and evenly aligned segments.
- Current position uses a black NOW marker.
- Completed, current, and future states require text or pattern differences, not color alone.
- Desktop may use one horizontal row.
- Mobile uses two columns or a clearly scrollable strip.

### Recommendation / decision panel

For Olavide's selected match, action, room, event, or operational recommendation:

- Mono status or category label.
- Clear sans-serif title.
- One-sentence reason.
- Two to four evidence rows with transparent labels.
- One primary action and at most one secondary action.
- Optional yellow emphasis on the most important reason.
- Never expose an unexplained AI score or confidence percentage.

### Chat or activity panel

- Panel title in mono uppercase.
- Underlined tabs when multiple channels exist.
- Timestamp in muted mono.
- Square initials marker.
- Composer anchored at the bottom of the panel on large screens.
- Send action is a square icon button with an accessible label.
- Empty, reconnecting, error, and sending states are required.

### Icons

- Use one consistent outline family.
- Prefer icons with the blunt, simple geometry seen in the portal.
- Default size 16–20px; stroke approximately 1.75–2px.
- Icon-only actions require an accessible name and 44×44px target.
- Do not use emoji as interface icons.

## 8. Data Visualization

- Favor tables, ranked lists, timelines, progress rules, and labeled metrics over decorative charts.
- Use black as the primary series.
- Supporting order: yellow, green, purple, light blue, red, amber.
- Use patterns, labels, or markers in addition to color.
- Avoid rounded chart containers, 3D charts, donuts with no comparison, and decorative gauges.
- Every chart must state its period, units, and takeaway.

## 9. Imagery

The portal style is primarily typographic and does not depend on photography.

For Olavide product screens:

- Prefer structured data and member-friendly language over large imagery.
- Use photography only when it materially helps identify a home, room, event, or maintenance issue.
- Crop images into square or rectangular frames with no radius.
- Do not use decorative stock photos inside operational dashboards.
- Do not hotlink Cohabs assets.
- Never expose real member data, protected addresses, or private photographs.

A public pitch or landing page may use permitted Cohabs-style imagery, but the authenticated application should remain portal-native.

## 10. Motion

- Default interaction transition: 150ms.
- Animate only opacity, transform, underline position, and small state markers.
- Panels must not float or bounce on hover.
- Modals and side panels may enter in 200–250ms.
- Countdown and live status updates should change without distracting pulses.
- Respect prefers-reduced-motion.

## 11. Voice and Copy

The portal voice is direct, operational, and human.

Use:

- Short headings such as HOME, MATCHES, HOUSE HEALTH, or NEXT ACTION.
- Clear state words: Connected, Ready, Needs review, Waiting.
- Brief explanations next to metrics.
- Action labels that say what happens: Review match, Open request, View evidence.
- Warm but concise recovery language.

Avoid:

- Marketing superlatives.
- “Leverage AI,” “revolutionary,” “smart magic,” or model names.
- Long introductory paragraphs before the main workflow.
- Cute language in privacy, safety, financial, or maintenance-critical moments.

## 12. Accessibility Baseline

Every implementation must include:

- WCAG AA contrast.
- Visible keyboard focus on every interactive control.
- Complete keyboard operation for navigation, tabs, dialogs, tables, and forms.
- Semantic heading order.
- Persistent form labels and descriptive errors.
- At least 44×44px touch targets.
- Status text that does not depend on color.
- Reduced-motion support.
- Responsive reflow without clipped content.
- Accessible names for icon-only buttons.
- Live regions only for meaningful status updates; avoid noisy countdown announcements.
- Patterns or text labels for timeline and chart states.

Yellow surfaces must always use black text. Muted text must not be used for essential instructions.

## 13. Page Blueprint

Every main Olavide screen should follow this sequence:

1. **Utility bar:** breadcrumb, page context, optional environment or connection control.
2. **Page header:** compact uppercase title, one-line human description, visible system state.
3. **Primary workflow:** the main decision or task in a warm bordered panel.
4. **Priority action:** one yellow panel or yellow-highlighted control.
5. **Evidence:** metrics, ranked options, reasons, history, or impact.
6. **Action:** one dominant next step.
7. **Recovery:** explicit empty, loading, error, and offline behavior.

Do not begin with a marketing hero. Begin with the user's current situation and what they can do next.

## 14. Definition of Done

Before a UI is ready:

- [ ] It uses the tokens in this document.
- [ ] It uses square borders and flat panels rather than rounded SaaS cards.
- [ ] It uses sans-serif body text and mono operational headings.
- [ ] It has no decorative gradients or default card shadows.
- [ ] One priority item is identifiable through yellow emphasis.
- [ ] The primary task is understandable within five seconds.
- [ ] Desktop and 390px mobile layouts have been visually checked.
- [ ] The desktop sidebar collapses cleanly on mobile.
- [ ] Interactive controls have hover, focus, active, loading, disabled, and error states where relevant.
- [ ] Keyboard navigation works.
- [ ] Text contrast passes WCAG AA.
- [ ] Status is not communicated through color alone.
- [ ] No real member data or protected addresses are present.
- [ ] No portal font, icon, logo, or image is redistributed without permission.
- [ ] Event-specific portal content is not copied unless the product requires it.
- [ ] The final demo visibly connects member value to business impact.

## 15. Open Decisions

Update this section before scaffolding the product:

- Final concept: Circles, Care, or Match.
- Product name and one-line promise.
- Primary user and role.
- Exact routes and navigation groups.
- Which screen receives the singular yellow highlight.
- Required metrics, timelines, tables, and operational states.
- Approved logo, font, and icon assets.
- Whether the product uses the full sidebar shell or a simplified top bar.

Until those decisions are recorded, this portal-native system applies to every generated Olavide page.
