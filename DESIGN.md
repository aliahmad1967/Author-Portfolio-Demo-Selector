# RS WP THEMES | Premium WordPress Themes, Templates, and Plugins

## Overview

**Product:** RS WP THEMES | Premium WordPress Themes, Templates, and Plugins
**URL:** https://rswpthemes.com/demo-page/?demo=author-portfolio-demo-selector
**Surface type:** blog
**Audience:** General readers
**Brand character:** Content-first editorial layout with a rich, diverse color palette and 6 typefaces.

> **Note:** Surface detection confidence is low. Verify the inferred audience and brand context before relying on this file.

### Design Principles

- Readability above all — optimise for sustained reading, not scanning.
- Content is the interface — typography and whitespace do the heavy lifting.
- Minimal chrome — navigation and UI should fade behind the content.

## Colors

| Token | Value | Role |
|-------|-------|------|
| color-1 | `#000000` | Text Primary |
| color-3 | `#687C90` | Text Secondary |
| color-2 | `#1970F0` | Accent |
| color-4 | `#0095EB` | Accent |
| color-5 | `#DFDFDF` | Text Light |
| color-6 | `#FFFFFF` | Text Light |

### Dark Mode

The theme toggle (sun/moon in the header) switches the palette by setting
`data-theme="dark"` on `<html>`. The choice is saved to `localStorage` and the
inline head script applies it before first paint; with no saved choice the
system `prefers-color-scheme` is used.

| Token | Dark value | Role |
|-------|-----------|------|
| color-1 | `#E8EEF5` | Text Primary |
| color-3 | `#9AAABB` | Text Secondary |
| color-2 | `#4C9EF5` | Accent |
| color-4 | `#66B2F7` | Accent Hover |
| color-5 | `#27323F` | Borders |
| color-6 | `#121A23` | Surfaces |
| page-bg | `#0B1118` | Page background |

## Typography

**Font stack:** Crisp Noto Sans Regular, Verdana, Roboto, sans-serif, FontAwesome, ui-sans-serif

| Level | Size | Usage |
|-------|------|-------|
| text-xs | 11px | Captions, metadata |
| text-sm | 15px | Labels, secondary text |
| text-base | 21px | Body text (default) |

**Weight scale:** 400 · 700
**Line heights:** 11px · 29.7143px · 16px · 15px

## Spacing

**Base unit:** 4px

`space-1: 2px` · `space-2: 5px` · `space-3: 10px` · `space-4: 15px` · `space-5: 20px` · `space-6: 21px` · `space-7: 40px` · `space-8: 60px`

## Shapes

**Border radius:** `radius-sm: 100%`

## Elevation

- **shadow-sm:** `rgba(0, 0, 0, 0.05) 0px 4px 10px 0px`

## Motion

- **duration-fast:** `all`
- **duration-fast:** `none`
- **duration-fast:** `background-color 0.1s linear, outline 0.15s ease-in-out, transform 0.15s ease-in-out`
- **duration-base:** `0.2s linear`

## Components

- **Buttons:** 1 detected
- **Links:** 14 detected
- **Lists:** 1 detected
- **Images:** 1 detected

## Do's and Don'ts

### Do

- Reference tokens by name, not raw values — agents and developers should use `color.text.primary`, not `#171717`.
- Define all interactive states: default, hover, focus-visible, active, disabled.
- Use the spacing scale for all padding, margin, and gap values.
- Write content in sentence case. Reserve ALL CAPS for acronyms only.
- Test every component at the smallest and largest breakpoint before shipping.

### Don't

- Do not introduce colors outside the extracted palette.
- Do not use arbitrary spacing values — stick to the scale.
- Do not mix border-radius values. Pin to the detected set (100%).
- Do not use full-uppercase text for body or paragraph content.
- Do not nest interactive elements (e.g. buttons inside links).
- Do not ship components without defining hover, focus-visible, and disabled states.

## Writing Tone

Informative, engaging, conversational. First person plural when appropriate.

## Authoring Workflow

When creating or updating a component guideline for this system, follow this sequence:

1. **State the intent** — one sentence on what the component does and why it exists.
2. **Map tokens** — list every color, spacing, typography, and radius token the component uses. No raw values.
3. **Define anatomy** — break the component into named parts (container, label, icon, etc.) with their token assignments.
4. **Specify states** — document every state: default, hover, focus-visible, active, disabled, loading, error, empty.
5. **Describe interactions** — keyboard, pointer, and touch behavior, including edge cases (long content, overflow, truncation).
6. **Add accessibility criteria** — write testable pass/fail checks (e.g. "focus ring must be visible at 3:1 contrast").
7. **List anti-patterns** — concrete examples of misuse with a brief explanation of why each is wrong.
8. **Close with a QA checklist** — a mechanical list of verifiable items (see Definition of Done below).

## Required Output Structure

Every component guideline produced from this system must contain these sections, in order:

1. Overview — purpose, when to use, when not to use.
2. Tokens and foundations — all referenced tokens from the tables above.
3. Anatomy and variants — named parts, variant matrix, responsive behavior.
4. States and interactions — full state table, keyboard/pointer/touch behavior.
5. Accessibility — ARIA attributes, contrast requirements, focus management, screen reader behavior.
6. Content guidelines — copy length, tone, capitalisation, placeholder text rules.
7. Anti-patterns — explicit examples of what not to build, with reasoning.

## Component Requirements

Every component built against this system must:

- Reference only tokens defined in the tables above — no hardcoded hex, px, or font values.
- Define all interactive states: default, hover, focus-visible, active, disabled, loading, error.
- Specify responsive behavior at the smallest and largest supported breakpoint.
- Handle edge cases: empty state, overflow / truncation, maximum content length.
- Include keyboard navigation (Tab, Enter, Escape, Arrow keys where applicable).
- Document ARIA roles, labels, and live-region behavior where relevant.
- Include known page component density: - **Buttons:** 1 detected
- **Links:** 14 detected
- **Lists:** 1 detected
- **Images:** 1 detected

## Definition of Done

A component is not complete until every item below is checked:

- Renders correctly in its default state (smoke test).
- All states documented and visually verified (hover, focus, disabled, loading, error, empty).
- All visual values use design tokens — zero hardcoded values.
- Keyboard navigation works without a pointer.
- No critical accessibility violations (contrast, ARIA, focus order).
- Tested at smallest and largest breakpoint.
- Anti-patterns section lists at least one concrete misuse example.
- Documentation covers purpose, usage, props/API, and limitations.
