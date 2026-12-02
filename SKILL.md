---
name: design-system-rs-wp-themes-premium-wordpress-themes-templates-and-plugins
description: >
  Apply the RS WP THEMES | Premium WordPress Themes, Templates, and Plugins design system when building or updating UI.
  Use when creating components, choosing colors or typography,
  or reviewing designs for blog interfaces.
---

# RS WP THEMES | Premium WordPress Themes, Templates, and Plugins — Design System Skill

## When to Use

- Building new UI components for RS WP THEMES | Premium WordPress Themes, Templates, and Plugins.
- Reviewing or updating existing component styles.
- Choosing colors, typography, or spacing for blog pages.
- Checking designs against the extracted token set.

## Context

- **Product:** RS WP THEMES | Premium WordPress Themes, Templates, and Plugins — https://rswpthemes.com/demo-page/?demo=author-portfolio-demo-selector
- **Surface:** blog
- **Audience:** General readers
- **Character:** Content-first editorial layout with a rich, diverse color palette and 6 typefaces.

## Tokens

### Colors

| Token | Value | Role |
|-------|-------|------|
| color-1 | `#000000` | Text Primary |
| color-3 | `#687C90` | Text Secondary |
| color-2 | `#1970F0` | Accent |
| color-4 | `#0095EB` | Accent |
| color-5 | `#DFDFDF` | Text Light |
| color-6 | `#FFFFFF` | Text Light |

### Typography

**Font stack:** Crisp Noto Sans Regular, Verdana, Roboto, sans-serif, FontAwesome, ui-sans-serif

| Level | Size | Usage |
|-------|------|-------|
| text-xs | 11px | Captions, metadata |
| text-sm | 15px | Labels, secondary text |
| text-base | 21px | Body text (default) |

**Weight scale:** 400 · 700
**Line heights:** 11px · 29.7143px · 16px · 15px

### Spacing

**Base unit:** 4px

`space-1: 2px` · `space-2: 5px` · `space-3: 10px` · `space-4: 15px` · `space-5: 20px` · `space-6: 21px` · `space-7: 40px` · `space-8: 60px`

### Shapes

**Border radius:** `radius-sm: 100%`

### Elevation

- **shadow-sm:** `rgba(0, 0, 0, 0.05) 0px 4px 10px 0px`

### Motion

- **duration-fast:** `all`
- **duration-fast:** `none`
- **duration-fast:** `background-color 0.1s linear, outline 0.15s ease-in-out, transform 0.15s ease-in-out`
- **duration-base:** `0.2s linear`

## Component Inventory

- **Buttons:** 1 detected
- **Links:** 14 detected
- **Lists:** 1 detected
- **Images:** 1 detected

## Constraints

### Always

- Use tokens from the tables above — do not introduce new values.
- Include hover, focus-visible, and disabled states for interactive elements.
- Follow the 4px spacing grid.
- Meet WCAG 2.2 AA contrast minimums.

### Never

- Do not introduce colors outside the extracted palette.
- Do not use arbitrary spacing values — stick to the scale.
- Do not mix border-radius values. Pin to the detected set (100%).
- Do not use full-uppercase text for body or paragraph content.
- Do not nest interactive elements (e.g. buttons inside links).
- Do not ship components without defining hover, focus-visible, and disabled states.

## Tone

Informative, engaging, conversational. First person plural when appropriate.

## Authoring Workflow

When creating or documenting a component for this system:

1. State intent — one sentence on purpose.
2. Map tokens — list every token the component uses.
3. Define anatomy — named parts with token assignments.
4. Specify states — default, hover, focus-visible, active, disabled, loading, error, empty.
5. Describe interactions — keyboard, pointer, touch, edge cases.
6. Add a11y criteria — testable pass/fail checks.
7. List anti-patterns — concrete misuse examples.
8. Close with the Definition of Done checklist.

## Output Structure

Component guidelines must contain, in order:

1. Overview (purpose, when to use, when not to use)
2. Tokens and foundations
3. Anatomy, variants, responsive behavior
4. States and interactions
5. Accessibility (ARIA, contrast, focus, screen reader)
6. Content guidelines (copy rules, tone)
7. Anti-patterns with reasoning

## Component Requirements

- Reference only tokens from the tables above.
- Define all states: default, hover, focus-visible, active, disabled, loading, error.
- Handle edge cases: empty, overflow, truncation, max content.
- Include keyboard navigation behavior.
- Document ARIA roles and labels.

## Definition of Done

- Default state renders (smoke test).
- All states visually verified.
- Zero hardcoded visual values — tokens only.
- Keyboard navigation works without pointer.
- No critical a11y violations.
- Tested at min and max breakpoint.
- At least one anti-pattern documented.
- Purpose, usage, and limitations documented.
