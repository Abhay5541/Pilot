---
description: Redesign a screen or group of screens using the frontend-design skill, keeping the base design's structure
---

When the user types `/redesign <screen or group>`, work in this order and do not skip the stop in step 2.

1. Read `.agents/skills/frontend-design/SKILL.md`, `.agents/skills/apple-design/SKILL.md`, `.agents/skills/emil-design-eng/SKILL.md` (and `gestures`, `animation-performance`, the Motion skill and the GSAP skills when you build motion, following `design/animation-stack.md`), `GEMINI.md`, `design/brief.md`, `design/screens.md`, and the matching file(s) in `design/reference/`.
2. Plan only, no code. Following the frontend-design skill for identity and the apple-design skill for behaviour: write a compact token system (4 to 6 named hex colours, type roles, layout idea, principles), propose 2 or 3 distinct visual directions with a short ASCII wireframe of the main screen for each, review them against `design/brief.md`, and revise any direction that looks like a generic default. Then STOP and ask the user which direction to build.
3. Build only the chosen direction with Next.js and Tailwind. Update the theme tokens in `src/app/globals.css` first, then shared components, then the screen.
4. Critique. Run the dev server, take a screenshot at 390px wide (staff and admin screens at tablet and desktop width), compare against the reference for structure and against the brief for look. Remove one decorative element. Run the `review-animations` skill on any motion you added. Fix problems.
5. Report what changed in a few lines and ask for approval before the next screen.

Skill roles: frontend-design decides the look (palette, type personality, layout, copy). apple-design decides the behaviour (instant press feedback, interruptible springs, no input lockouts, reduced-motion support, simplicity, clear feedback and wayfinding). Follow `design/brief.md` section "Using both skills" when they conflict.

Keep from the base design: routes, screen content, states, data fields, and the flow between screens. The visual style, typography, imagery and layout details may change.
