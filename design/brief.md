# Design brief

## Subject
A QR snack-ordering product for cinemas in India. Moviegoers order and pay by UPI, get a token, and collect pre-packed snacks at the interval. Staff pack and hand over orders. Admins manage the menu.

## People and moments
- Customer, in a dark hall: orders from their seat during the film, one-handed. A bright screen disturbs neighbours, so the design needs a dim theme that follows the phone's dark-mode setting (prefers-color-scheme). The default look is light.
- Customer, in the lit lobby at the interval: shows the token at the counter. It must be readable at arm's length and in seconds, even when rushed or holding drinks.
- Counter staff: tablet in a busy, noisy counter. Need to read token numbers and item lists at a glance and tap big targets.
- Owner/admin: desktop or laptop, occasional use.

## The primary job of each side
- Customer: order in under 90 seconds, then collect without queuing.
- Staff: pack and hand over fast, with no mistakes.

## What to keep from the base design (design/reference/)
Screen list, routes, content, states, the order of the flow, and the ticket-style token with live status. These are decided.

## What may change
Colour, typography, layout details, illustration style, spacing, and the feel of the brand. The base design is a structure guide, not a style to copy. Choose a point of view specific to cinema concessions in India (lobby signage, menu boards, ticket stubs, counter packaging) rather than a generic dark app look.

## What I dislike about the current look
- Too dark and heavy.
- Looks generic and AI-made.

Fix: the default theme is light and airy. Avoid the gold-on-black cinema cliche, glowing or gradient effects, emoji or clip-art icons, and cards that all look identical. The dim theme exists only for use in the dark hall, and must still feel light and friendly, not heavy.

## What I like
A clean and simple food-delivery app feel: white surfaces, generous space, large food photos, one strong accent colour, rounded cards, a sticky cart bar at the bottom, clear prices, and very little text. Make it feel specific to cinema through the ticket-stub token and warm, plain wording, not through dark colours or decoration.
Reference apps/screenshots: [add if you have any].

## Brand
No brand yet. Use a placeholder: theatre name "[THEATRE NAME]", a simple wordmark in a swappable logo slot, and ONE accent colour token so a real brand can replace it in a single change. Do not hard-code the accent anywhere else.

## Rules
Mobile first at 390px. Touch targets at least 44px. Visible keyboard focus. Readable contrast. Errors explain what went wrong and how to fix it. Buttons say exactly what happens (for example "Pay with UPI", "Mark ready").

## Using both skills
- frontend-design owns the visual identity. apple-design owns how it feels and behaves. If they conflict, this brief decides.
- Fonts: a distinctive display face for headings and token numbers is fine, but body text must fall back to a system font that supports Indian scripts (Tamil, Hindi), because a language switcher is planned. Check glyph coverage before choosing a face.
- Performance: customers use mid-range and low-end Android phones on weak mobile data. Use backdrop blur on at most one or two surfaces (cart bar, bottom sheet), animate only transform and opacity, and keep images small.
- Motion budget: one memorable moment, the token ticket changing from Packing to Ready. Everything else is quick feedback on press. No entrance animations on the staff dashboard, where speed matters more than polish. Respect prefers-reduced-motion.
- Gestures: keep to a draggable cart sheet and large tap targets. Do not add swipe gestures that hide important actions.
- Haptics and sound: the Vibration API is not reliable on iPhones, so never depend on it. Use it only as an extra on Android.
- Forgiveness: removing a cart item can be undone for a few seconds. Do not add confirmation dialogs except for refunds.
- Labels: name actions by what happens ("Pay with UPI", "Mark ready", "Handed over").

## Emil Kowalski skills (installed from emilkowalski/skills)
Use only these: emil-design-eng (craft and motion), animate, review-animations, gestures, animation-performance, apple-design. Ignore write-swift (we are not building a Swift app). ask-sonner is optional: use Sonner only if we decide to build the undo toast with it.
Rule: before adding any animation, say what it communicates. If it only decorates, leave it out. Staff screens get no decorative motion.
