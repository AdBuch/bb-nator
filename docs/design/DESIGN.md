# BB-NATOR Worlds — desktop-first design system
Decision 2026-12-18, first UI increment (demo / authenticated shell).
## Principles
- 2560×1440 primary canvas; responsive at 1920×1080, laptop and mobile; no fixed viewport requirement.
- Visual richness on discovery and home, quiet legible productive surfaces on tasks and review. Original illustration set, compact navigation and direct actions. No autoplay, artificial urgency, streak pressure or ranking.
- Content creators, not consumption: project missions, creative learning contributions, peer review, journals, knowledge evidence. Two clicks for key actions; cards use real buttons, visible focus, reduced motion support.
- Home (Pulse) combines project hero, Challenges, learning worlds, tasks and reviews. Studio = actual task flow. Quest = interactive labs. Future Journal and AI Mentor clearly marked until available.
- Illustrations are generated specifically for the project, art sheet at frontend/src/assets/worlds/worlds.svg wrapping a compressed WebP (1536×1024). No external asset request or personal data. Six equal square tiles in 3×2 layout, top MailMarmot/Git/SQL, bottom AI/review/journal. Decorative only; all card descriptions and actions remain HTML and keyboard accessible.
## Function first
The home opens existing demo tasks/reviews, existing Git/SQL challenge directly, and first synthetic SMTP simulator. Review links are internal demo review workflow, not automated GitHub reviews. Logged-in roles use the same discovery hub, but real educational API routes remain closed. No fake metrics, no personal data in the demo. Existing high-contrast detail pages remain intact; a later unified light/dark token system can convert them without compromising game readability.
## Learning module contract (next increments)
Discover → Explore → Explain → Practice → Proof → Feedback. Theory with original visual material, interactive simulation, open text response, application/transfer and rubric-based LLM feedback with transparent evidence and human review. The first SMTP lab has basic sequence feedback and an open reflection field; no LLM, no persisted answers. Paste/drop restriction in this exercise is only a didactic nudge and must allow accommodations in real assessments, not claim cheating detection.
Integrate learn-ai existing 18 lessons and 6 labs as versioned modules with context and rubrics. AI Mentor profiles use approved task context, learner level, focus and assistance levels; no complete solution unless permitted. Future review adapters trigger against pinned commits, redact/filter data, enforce scoped repositories and no agent writes/merge by default. Peer submit before AI feedback reveal. Future Content Studio supports draft learning contributions, mentor approval, publishing internal content. No real personal data or private code goes to an external model without approved policy.
## Verification
- Home with six visual cards, open Git/SQL directly, preserve demo role switches and task flow, SMTP wrong/correct sequence and reset, back to home, AI/Journal views honestly marked previews.
- Authenticated UI: learner and mentor access hub; admin/auditor-only roles do not inherit educational access. Existing session API remains unchanged.
- Check at 2560×1440, 1920×1080, 1366×768 and 390×844, keyboard and reduced motion. Build and tests in CI. Preview imagery doesn't imply a real deployment or integration.

## Education journey (v0.2 demo)
Five clickable reference-world cards use the existing original art sheet, with high-contrast overlays and text task coverage. The eight-semester example journey highlights the selected learner's current semester, never presumed completion. A compact scrollable team matrix shows task links and reviewed task evidence for each demo learner; cell actions filter the individual plan and linked tasks. Colour is redundant with text/counts. No new external assets or dependencies.

## Authentifizierter Workspace (v0.2)
- Die ursprüngliche Worlds-Visualsprache bleibt auch nach dem Login erhalten: durchgehende Sidebar mit direkten Links zu Missionen, Ausbildungskompass und Feedback; gleiche indigo/violette Flächen, türkisfarbene Highlights und vorhandene sechs Originalillustrationen. Keine externen Bilder oder neuer Asset-Download.
- Mission Studio, Ausbildungskompass und Review Arena nutzen jeweils einen eigenen Hero und zwei visuelle Direktzugriffe. Aufgaben sind kompakte, funktionale Karten mit dekorativer Projektillustration, Status, Zeitbudget, Zielbezug und Feedback; die ausführlichen Formulare und Nachweise bleiben ruhig und lesbar.
- Rollen-/Mandantengrenzen unverändert; Home- und Sidebar-Navigation öffnen direkt die passende geschützte Ansicht. Keine erfundenen Metriken. Die administrativen Formulare und Übungswelten bleiben auf ihren funktionalen Flächen.
