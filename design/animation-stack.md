# Animation stack: Motion + GSAP

## Install (in the project folder)
```bash
npm install motion gsap @gsap/react
npx motion-ai
npx skills add https://github.com/greensock/gsap-skills --agent antigravity
```
- `motion` is the new name of Framer Motion. Import from `motion/react`, not `framer-motion`.
- `npx motion-ai` installs Motion's free, MIT-licensed agent skill. Optional: Motion also offers a free docs MCP server at https://mcp.motion.dev.
- GSAP is free, including all plugins. Its official skills install several modules; for this project use gsap-core, gsap-timeline, gsap-react (useGSAP) and gsap-performance. Ignore ScrollTrigger and the plugin skills.
- Read each SKILL.md before using it, and delete any "Initial Response" section.

## Who animates what (one library per element, never both)
| Need | Use | Why |
|---|---|---|
| Press feedback, steppers, add-to-cart, cart bar | **Motion** | Springs, interruptible, small API |
| Draggable cart sheet, layout changes, items entering and leaving (undo toast, removed rows) | **Motion** | Drag, layout and AnimatePresence are built in |
| Token ticket "Packing -> Ready" moment | **Motion first.** Use GSAP only if you need a precise multi-step timeline | Timeline sequencing is GSAP's strength |
| Staff dashboard | **None** (colour or opacity change at most) | Speed beats polish |
| Admin screens | **None** | Same |

## Rules
- Phones are mid-range Android on weak data. Prefer Motion alone. If GSAP is used, load it with a dynamic import only on the screen that needs it (the e-bill page), not in the shared bundle.
- Animate only transform and opacity. Respect prefers-reduced-motion (use Motion's reduced-motion support and `gsap.matchMedia`).
- GSAP in React: use the `useGSAP` hook so animations are cleaned up.
- Every animation must say what it communicates. Decoration is cut.
- Never animate the same element with both libraries.
