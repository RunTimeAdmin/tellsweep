// The HTML and CSS checks: the look and wording of generated sites, plus accessibility and SEO basics.
// The rules come from the author's de-slop and Text guidelines plus checks adapted from OpenDesign's lint-artifact.ts
// (Apache-2.0), unslop-anything's detect.js (MIT), ui-ux-pro-max's ux-guidelines.csv (MIT), the Front-End Checklist's
// rules (MIT), seo-skills (MIT), Hallmark's gates (MIT), Checka11y.css (MIT), A11Y.css (MIT) and stylelint-a11y (MIT),
// all in LICENSES/. It is greppy on purpose: no dependencies, quick, and every finding carries a snippet so a person
// can judge it. It reads .html, .htm and .css files only, so copy that a script writes into the page is not checked.
//
// These checks share one pass over the site (resolved custom properties, site-wide answers such as "is there a
// :focus-visible style anywhere"), so they live together here. New checks that read one file at a time go in
// src/rules/ instead: see CONTRIBUTING.md.
import { posix } from 'node:path';
import { keeper } from './waivers.mjs';
import { HEAVY_IMAGE_BYTES } from './site-root.mjs';

// id: [severity, what it is, what to do]
// the release that added each site rule, when later than 0.1.0 (the first release had all the others)
export const SITE_SINCE = {
  'no-favicon': '0.15.0', 'no-404-page': '0.15.0', 'no-privacy-page': '0.15.0', 'no-terms-page': '0.15.0', 'heavy-image': '0.15.0',
  'broken-link': '0.15.0', 'form-no-validation': '0.15.0', 'relative-og-image': '0.15.0',
  'numbered-eyebrow': '0.31.0', 'scroll-cue': '0.31.0', 'border-wide-shadow': '0.45.0',
};
// The site rules that look for the stock generated look and copy, as opposed to accessibility, search and HTML
// quality. These are signals, not proof: human designers use gradients and tracked caps too. bench/ai-sample.mjs and
// docs/precision.md report the two groups apart, since they are wrong in different ways.
export const SITE_LOOK = new Set([
  'ai-default-indigo', 'emoji-icon', 'filler-copy', 'instrument-serif-italic', 'invented-metric', 'left-accent-card',
  'purple-gradient', 'trust-gradient', 'caps-tracking', 'fake-urgency', 'gradient-text', 'italic-word-heading',
  'long-dash', 'nested-cards', 'placeholder-image', 'single-typeface', 'slop-copy', 'stock-display-font',
  'tight-headline-tracking', 'unverified-claim', 'bounce-easing', 'browser-chrome', 'decorative-pulse',
  'eyebrow-label', 'filler-words', 'glass-everywhere', 'glow-shadow', 'hover-scale', 'icon-tile', 'proof-claim',
  'status-dot', 'template-punctuation', 'oops-error', 'few-weights', 'scale-from-zero', 'numbered-eyebrow', 'scroll-cue',
  'border-wide-shadow',
]);

export const SITE_RULES = {
  'purple-gradient': ['P1', 'Violet or indigo gradient, the stock AI palette.', 'Use a flat surface or one brand color.'],
  'trust-gradient': ['P1', 'Two-stop blue to cyan "trust" gradient.', 'Use a flat surface or one brand color.'],
  'ai-default-indigo': ['P1', 'Default Tailwind indigo or violet used as a color.', 'Pick the brand accent on purpose.'],
  'emoji-icon': ['P1', 'Emoji used as an icon in a heading, button, list item or icon element.', 'Use a small SVG icon, or none.'],
  'left-accent-card': ['P1', 'Rounded box with a colored left border, the stock AI card.', 'Drop the radius or the left border.'],
  'invented-metric': ['P0', 'Stock startup claim such as "10x faster" or "99.9% uptime".', 'Use a sourced number or cut it.'],
  'filler-copy': ['P0', 'Placeholder copy (lorem ipsum, "feature one").', 'Write the real copy.'],
  'instrument-serif-italic': ['P1', 'Italic Instrument Serif, the loudest current tell.', 'Emphasize another way, or not at all.'],
  'single-typeface': ['P1', 'The whole site is set in one typeface.', 'Pair a display face for headlines with a body face.'],
  'stock-display-font': ['P1', 'Headlines set in a stock generated-site face (Inter, Geist, Poppins and the like).', 'Use a display face, or set this one by hand.'],
  'tight-headline-tracking': ['P1', 'Large headline with tight negative tracking (-0.02em or tighter).', 'Use the display optical size and set tracking by hand.'],
  'gradient-text': ['P1', 'Gradient clipped onto text.', 'Drop it unless it earns its place.'],
  'caps-tracking': ['P1', 'ALL CAPS text with less than 0.06em letter-spacing.', 'Give it 0.06em or more.'],
  'long-dash': ['P1', 'Em-dash or spaced en-dash in the copy.', 'Use a comma, a period or parentheses.'],
  'slop-copy': ['P1', 'Stock AI wording (seamless, unlock, elevate, delve, "it\'s not just X, it\'s Y").', 'Say the specific thing.'],
  'placeholder-image': ['P1', 'Image from a placeholder service (Unsplash, picsum and the like).', 'Use the real image, kept with the site.'],
  'few-weights': ['P2', 'Three font weights or fewer across the site.', 'Use a wider or more distinctive range of weights.'],
  'filler-words': ['P2', 'Filler or hedging (basically, essentially, of course).', 'Cut it.'],
  // The rules below are adapted from unslop-anything's detect.js (MIT), for plain HTML and CSS.
  'clickable-div': ['P1', 'Click handler on an element a keyboard cannot reach (a div, span, or an a with no href).', 'Use a <button> for actions and an <a href> for links.'],
  'focus-removed': ['P1', 'Focus outline removed, and the site has no :focus-visible style anywhere.', 'Keep a visible :focus-visible outline or ring.'],
  'img-no-alt': ['P1', 'Image with no alt attribute.', 'Describe what it shows, or alt="" for decoration.'],
  'zoom-disabled': ['P1', 'Pinch zoom turned off in the viewport tag.', 'Remove maximum-scale and user-scalable.'],
  'reduced-motion': ['P1', 'Animation on a site with no prefers-reduced-motion rule anywhere.', 'Add a @media (prefers-reduced-motion: reduce) fallback.'],
  'nested-cards': ['P1', 'A card inside a card.', 'Keep one container level; group with spacing or a divider.'],
  'oops-error': ['P1', '"Oops" or "Something went wrong": no cause, no next step.', 'Say what failed and what the reader can do.'],
  'unverified-claim': ['P1', 'Social proof such as "Trusted by 10,000+ teams".', 'Use a real, sourced number, or cut it.'],
  'transition-all': ['P2', 'Transition on every property (reported once a file).', 'Name the properties: transition: color .2s, transform .2s.'],
  'hover-scale': ['P2', 'Something that is not a button grows or lifts on hover.', 'Show hover with a color or surface change.'],
  'decorative-pulse': ['P2', 'Animation that loops forever on something that is not loading.', 'Animate only what is live or loading.'],
  'border-wide-shadow': ['P2', 'Three or more boxes on the site with both a 1px border and a wide, soft drop shadow (24px blur or more). Reported once, with the count.', 'Lift a box one way: keep the border, or keep a tighter shadow.'],
  'glow-shadow': ['P2', 'Colored glow shadow.', 'Shadows carry depth, not color: use a soft neutral one, or none.'],
  'numbered-eyebrow': ['P2', 'Numbered labels set over sections or steps ("01 · Select", "02 / Review"), two or more in one file.', 'Let the headings carry the order, or use a real list.'],
  'scroll-cue': ['P2', 'A "Scroll to explore" or "Scroll down" cue under a hero.', 'Drop it; people know how to scroll.'],
  'status-dot': ['P2', 'Small colored dot, a stock decoration beside labels.', 'Keep it only for a real status, with words beside it.'],
  'icon-tile': ['P2', 'Icon in a tinted rounded square, the stock feature-card icon.', 'Put the icon inline in the text color, or drop it.'],
  'glass-everywhere': ['P2', 'Frosted glass (backdrop-filter) on three or more surfaces.', 'Keep blur for bars and sheets; make content opaque.'],
  'vague-button': ['P2', 'Button or link that says Submit, Click here or Tap here.', 'Use a verb and an object: "Book a table".'],
  // from ui-ux-pro-max's ux-guidelines.csv (MIT)
  'low-contrast': ['P1', 'Text and background in one rule fall under WCAG AA (4.5:1, or 3:1 for large text).', 'Darken the text or lighten the background until it passes.'],
  'unnamed-control': ['P1', 'Button or link with no text and no aria-label, so a screen reader says only "button".', 'Add an aria-label, or visible text.'],
  'input-no-label': ['P1', 'Form field with no label (a placeholder is not one).', 'Add a <label for>, wrap it in a <label>, or give it an aria-label.'],
  'no-viewport': ['P1', 'Page with no viewport meta tag, so phones render it at desktop width.', 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.'],
  'paste-blocked': ['P1', 'Paste is blocked on a field, which breaks password managers.', 'Remove the onpaste handler.'],
  'heading-skip': ['P2', 'Heading level skips one or more (an h1 followed by an h3).', 'Go down one level at a time; size headings with CSS.'],
  'input-type': ['P2', 'Email or phone field typed as plain text, so phones show the wrong keyboard.', 'Use type="email" or type="tel".'],
  'autocomplete-off': ['P2', 'autocomplete="off" on a form or a field browsers can fill.', 'Remove it, or set the right autocomplete token.'],
  'layout-animation': ['P2', 'Transition or keyframes on top, left, width, height or margin, which forces layout every frame (once a file).', 'Animate transform and opacity instead.'],
  'huge-z-index': ['P2', 'z-index of 9999 or more.', 'Use a small scale (10, 20, 30, 50) kept in one place.'],
  'tiny-text': ['P2', 'Body text under 12px.', 'Use 16px for body text, 12px at the least for small print.'],
  'tight-line-height': ['P2', 'Body text with line-height under 1.3.', 'Use 1.5 to 1.75 for body text.'],
  'vh-height': ['P2', 'height or min-height of 100vh with no dvh or svh beside it, which hides content under phone browser bars.', 'Add a min-height: 100dvh line after it.'],
  'small-target': ['P2', 'Button smaller than 24 by 24px with no padding.', 'Make it at least 24px, 44px for touch.'],
  // from Front-End-Checklist's rules (MIT)
  'no-doctype': ['P1', 'Page that does not start with <!doctype html>, so browsers render it in quirks mode.', 'Put <!doctype html> on the first line.'],
  'no-lang': ['P1', '<html> with no lang attribute, so screen readers guess the language.', 'Add lang="en" (or the page\'s language).'],
  'no-title': ['P1', 'Page with no <title>, or an empty one.', 'Give each page its own title.'],
  'duplicate-title': ['P1', 'The same <title> on more than one page.', 'Give each page its own title.'],
  'duplicate-id': ['P1', 'Two elements on one page share an id.', 'Make each id unique on the page.'],
  'bad-json-ld': ['P1', 'A JSON-LD block that does not parse, so search engines ignore it.', 'Fix the JSON (trailing commas, quotes).'],
  'iframe-no-title': ['P1', '<iframe> with no title.', 'Add a title that says what the frame holds.'],
  'aria-hidden-focusable': ['P1', 'Something a keyboard can reach sits inside aria-hidden="true", so it is focusable but silent.', 'Remove aria-hidden, or make the inside unfocusable (inert, tabindex="-1").'],
  'charset-missing': ['P2', 'No <meta charset>, or it comes after the first 1024 bytes.', 'Make <meta charset="utf-8"> the first thing in <head>.'],
  'img-no-size': ['P2', 'Image with no width and height (or CSS aspect-ratio), so the page jumps as it loads.', 'Add width and height attributes matching the image, or an aspect-ratio in CSS.'],
  'lazy-first-image': ['P2', 'The first image on the page is loading="lazy", which delays what the reader sees first.', 'Drop loading="lazy" on it; add fetchpriority="high" if it is the hero.'],
  'broken-idref': ['P2', 'for, aria-labelledby, aria-describedby or aria-controls names an id that is not on the page (a script may add it).', 'Point it at an id that exists.'],
  'duplicate-description': ['P2', 'The same meta description on more than one page.', 'Write a description for each page.'],
  'canonical-mismatch': ['P2', 'The canonical link and og:url name different addresses.', 'Make them the same URL.'],
  'font-display': ['P2', '@font-face with no font-display, so text can stay invisible while the font loads.', 'Add font-display: swap (or optional).'],
  'meta-refresh': ['P2', '<meta http-equiv="refresh"> redirect.', 'Use a server redirect (a 301 in .htaccess).'],
  'empty-heading': ['P2', 'Heading with no text.', 'Give it words, or remove it.'],
  'mixed-content': ['P1', 'A script, style, image, frame, media file, icon or CSS url() loaded over http://. On an https page the browser blocks it or marks the page not secure.', 'Use https:// or a relative path.'],
  'font-not-woff2': ['P2', '@font-face that downloads a font with no WOFF2 file in its src. TTF, OTF and WOFF are larger.', 'Convert the font to WOFF2 and list it first in src.'],
  'scale-from-zero': ['P2', 'Something scales from or to scale(0), so it pops out of nothing.', 'Start at scale(0.9) to scale(0.97) with opacity 0.'],
  'ease-in-transition': ['P2', 'Transition with ease-in, which starts slow at the moment the reader is watching.', 'Use ease-out for things that enter or leave, ease for hover and color.'],
  'sticky-hover': ['P2', 'Hover styles outside @media (hover: hover), so a tap on a phone leaves them stuck on (reported once).', 'Wrap hover rules in @media (hover: hover) and (pointer: fine).'],
  'slow-ui-motion': ['P2', 'Transition on a control over 300ms, or on a menu, drawer, modal or toast over 500ms.', 'Keep controls at 100 to 250ms and panels at 500ms or less.'],
  // ideas from Illyism/seo-skills (MIT): on-page, seo-roast and seo-blog-images
  'noindex-left-on': ['P1', 'A robots meta tag says noindex, or robots.txt disallows / for every crawler, so search engines drop the page or the site.', 'Remove it before launch; keep noindex for error and private pages only.'],
  'no-description': ['P2', 'Page with no meta description, so search results show whatever text they pick.', 'Write a description of one or two sentences for each page.'],
  'no-canonical': ['P2', 'Page with no canonical link.', 'Add <link rel="canonical" href="..."> with the page\'s full https address.'],
  'no-og-image': ['P2', 'Page with no og:image, so a shared link shows no picture.', 'Add <meta property="og:image"> pointing at a 1200x630 image.'],
  'h1-count': ['P2', 'Page with no <h1>, or more than one.', 'Give each page exactly one <h1> that says what the page is.'],
  'title-length': ['P2', 'Title under 30 or over 60 characters: too short to say much, or cut off in search results.', 'Aim for 30 to 60 characters, the main words first.'],
  'generic-image-name': ['P2', 'Image file named image1, hero, screenshot, untitled, a number or an ID, which tells search engines nothing.', 'Name it for what it shows: tequila-bar-counter.webp.'],
  'robots-sitemap': ['P2', 'The site has no robots.txt or sitemap.xml, or robots.txt has no Sitemap: line (reported once each).', 'Add both at the site root and point robots.txt at the sitemap.'],
  // from Hallmark's gates (MIT): references/gates.md
  'italic-word-heading': ['P1', 'One word or a short phrase set in italics inside an otherwise roman heading.', 'Set the whole heading one way, or break the line.'],
  'autoplay-unmuted': ['P1', '<video autoplay> without muted, so browsers refuse to play it or it plays sound unasked.', 'Add muted and playsinline, or drop autoplay.'],
  'hidden-until-js': ['P1', 'A reveal class hides content (opacity: 0 or visibility: hidden) until a script shows it, so the page is blank before the script runs or if it fails.', 'Scope the hidden state to a class a script sets (html.js .reveal), or use a CSS animation that runs on its own.'],
  'focus-fade': ['P2', 'A focus style that fades in with a transition.', 'Show focus rings at once: no transition on outline or box-shadow for :focus.'],
  'pure-black-white': ['P2', 'Pure #000 or #fff (black, white) as a color outside the color variables (reported once a file).', 'Tint it toward the brand hue, or keep the absolute in one custom property.'],
  'too-many-families': ['P2', 'More than three font families across the site.', 'Keep a display face, a body face and at most one more.'],
  'caps-display-leading': ['P2', 'An all-caps headline with line-height under 1, so lines collide when it wraps.', 'Use 1.0 at least; 1.02 to 1.08 reads best.'],
  'template-punctuation': ['P2', 'Meta strings joined by middle dots (A \u00b7 B \u00b7 C), or an arrow glued to link or button text (Learn more \u2192).', 'Use real structure (separate lines, a list) and plain link text.'],
  'vw-width': ['P2', 'width or min-width of 100vw, which overflows sideways wherever a scrollbar takes space.', 'Use width: 100%.'],
  'double-sticky': ['P2', 'Two elements stuck at top: 0 in one file, so one slides under the other.', 'Offset the second by the first one\'s height.'],
  'bounce-easing': ['P2', 'A transition with cubic-bezier easing that overshoots (a y value above 1 or below 0).', 'Use an ease-out curve that settles without bouncing.'],
  'svg-no-label': ['P2', 'Inline <svg> or <canvas> with no aria-hidden and no name, so a screen reader meets an unnamed graphic.', 'Add aria-hidden="true" to decoration, or role="img" with an aria-label.'],
  'browser-chrome': ['P2', 'A hand-drawn browser or window bar (traffic-light dots, a fake address pill), found by its class name.', 'Show a real screenshot in a <figure>, or no frame at all.'],
  'eyebrow-label': ['P2', 'A small label (eyebrow, kicker, overline) set just before a heading to announce it.', 'Let the heading say it; drop the label or make it real content.'],
  'straight-quotes': ['P2', 'Straight double quotes around words in the copy (reported once a page).', 'Use curly quotes: \u201c and \u201d.'],
  // from Checka11y.css (MIT), A11Y.css (MIT) and stylelint-a11y (MIT)
  'nested-interactive': ['P1', 'A link, button, field, <details>, <label> or frame inside a link or button, which screen readers and keyboards cannot untangle.', 'Keep one interactive element; move the other beside it.'],
  'list-markup': ['P1', 'A <ul> or <ol> child that is not <li>, or a <dl> child that is not <dt>, <dd> or <div>, so the list is read wrongly.', 'Wrap the item in <li> (or <dt>/<dd>).'],
  'positive-tabindex': ['P1', 'tabindex greater than 0, which reorders the keyboard path away from the page order.', 'Use tabindex="0" or none, and order the markup instead.'],
  'bad-dir': ['P1', 'dir attribute with a value other than ltr, rtl or auto.', 'Use dir="ltr", "rtl" or "auto".'],
  'role-img-no-name': ['P1', 'An element with role="img" and no aria-label or aria-labelledby, so it is announced as an unnamed image.', 'Add an aria-label, or aria-hidden="true" if it is decoration.'],
  'tabindex-removed': ['P2', 'tabindex="-1" on a link, button, field or frame that is not hidden, which takes it off the keyboard path.', 'Remove it, unless a script moves focus inside a widget (tabs, menus).'],
  'link-as-button': ['P2', 'A link with href="#", an empty href or javascript:, which is a button pretending to be a link.', 'Use a <button> for actions and a real address for links.'],
  'button-no-type': ['P2', 'A <button> in a form with no type, so it submits the form when pressed.', 'Add type="button", or type="submit" when it should submit.'],
  'unlabelled-navs': ['P2', 'More than one <nav> on a page and at least one has no aria-label or aria-labelledby, so screen readers list them all as "navigation".', 'Name each one: aria-label="Main", aria-label="Footer".'],
  'accesskey': ['P2', 'accesskey attribute, which clashes with screen reader and browser shortcuts.', 'Remove it.'],
  'generic-alt': ['P2', 'Alt text that says what the thing is instead of what it shows (image, logo, photo of, a file name).', 'Describe what the image shows, or alt="" for decoration.'],
  'new-tab-unannounced': ['P2', 'Links that open a new tab or window without saying so (reported once a page).', 'Say "(opens in a new tab)" in the text or label, or drop target="_blank".'],
  'doc-link-unannounced': ['P2', 'A link to a PDF, Word, Excel or PowerPoint file whose text does not say so.', 'Name the format and size in the link: "Menu (PDF, 2 MB)".'],
  'underline-element': ['P2', 'A <u> element, which reads as a link.', 'Use <em> or <strong>, or style a span.'],
  'section-no-heading': ['P2', 'A <section> with no heading and no aria-label, so it gives screen reader users nothing to jump to.', 'Give it a heading, or use a <div>.'],
  'obsolete-element': ['P2', 'An obsolete element (center, font, marquee, blink, big, tt, strike, frame and the like).', 'Use CSS and current elements instead.'],
  'fake-disabled': ['P2', 'A button or link styled as disabled by a class but with no disabled or aria-disabled attribute, so it still works and is announced as active.', 'Add disabled (buttons) or aria-disabled="true".'],
  'text-justify': ['P2', 'text-align: justify, which leaves uneven gaps that make text harder to read for people with dyslexia.', 'Use text-align: start.'],
  // from ai-deslop's honesty gate (MIT): skills/ai-deslop/scripts/audit.py
  'fake-urgency': ['P1', 'Invented scarcity or live activity ("only 3 spots left", "12 people are viewing", "offer ends soon").', 'Cut it, or wire it to real numbers.'],
  'proof-claim': ['P2', 'A credential or press claim with nothing to back it ("As seen on", "award-winning", \u2605\u2605\u2605\u2605\u2605, "SOC 2", "HIPAA compliant").', 'Link the award, article, review source or audit report, or cut it.'],
  'three-dot-ellipsis': ['P2', 'Three periods (...) where an ellipsis belongs (reported once a page).', 'Use the ellipsis character: \u2026'],
  // launch readiness: what a site most often ships without. The whole-site checks run only on a folder that is a
  // website (src/site-root.mjs says when), so a library with HTML examples is left alone.
  'no-favicon': ['P2', 'A website with no favicon: no favicon file and no <link rel="icon"> on any page, so tabs and bookmarks show a blank icon (reported once).', 'Add favicon.ico or an SVG icon at the site root and link it from every page.'],
  'no-404-page': ['P2', 'A website with no 404 page (404.html, a framework not-found page or a catch-all route), so a mistyped address shows the host\'s bare error (reported once).', 'Add a 404 page that links back to the home page.'],
  'no-privacy-page': ['P1', 'A website that collects personal data (an email, phone or password field, analytics, sign-in or payments) with no privacy policy page or link (reported once).', 'Publish a privacy policy that says what you collect and why, and link it from the footer and the form.'],
  'no-terms-page': ['P2', 'A website with accounts or payments and no terms page or link (reported once).', 'Publish terms of service and link them from the footer and the sign-up or checkout page.'],
  'heavy-image': ['P2', `An image file the site serves that is over ${HEAVY_IMAGE_BYTES / 1024} KB, which slows the page on a phone connection.`, 'Resize it to the largest size it is shown at and save it as WebP or AVIF.'],
  'broken-link': ['P2', 'A link or image on a page that points at a file the site does not have.', 'Fix the address, or add the missing page or image.'],
  'form-no-validation': ['P2', 'A form with two or more fields and no required, pattern, minlength or type checks on any of them, so an empty or junk submission goes through.', 'Mark the fields a reader must fill as required and give email and phone fields their types; check again on the server.'],
  'relative-og-image': ['P2', 'og:image or twitter:image given as a relative path, which link previews cannot load.', 'Use the image\'s full https:// address.'],
};

// Colors and patterns below are adapted from OpenDesign's lint-artifact.ts (Apache-2.0).
export const PURPLE = ['#a855f7', '#9333ea', '#7c3aed', '#6d28d9', '#581c87', '#8b5cf6', '#a78bfa', '#c4b5fd', '#ddd6fe', '#ede9fe',
  '#6366f1', '#4f46e5', '#4338ca', '#3730a3', '#312e81', '#818cf8', '#a5b4fc', '#c7d2fe', '#e0e7ff', '#eef2ff'];
const INDIGO = ['#6366f1', '#4f46e5', '#4338ca', '#3730a3', '#8b5cf6', '#7c3aed', '#a855f7'];
export const BLUE = ['#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a', '#60a5fa', '#93c5fd', '#bfdbfe', '#0ea5e9', '#0284c7', '#0369a1', '#38bdf8', '#7dd3fc'];
export const CYAN = ['#06b6d4', '#0891b2', '#0e7490', '#155e75', '#164e63', '#22d3ee', '#67e8f9', '#a5f3fc'];
export const EMOJI = ['✨', '🚀', '🎯', '⚡', '🔥', '💡', '📈', '🎨', '🛡', '🌟', '💪', '🎉', '👋', '🙌', '✅', '⭐', '🏆'];
export const METRIC = /\b\d+(?:×|x)\s+(?:faster|better|easier|cheaper|more\s+(?:productive|efficient))\b|\b99\.\d+%\s+uptime\b|\bzero[- ]downtime\b/gi;
export const FILLER = /\bfeature\s+(?:one|two|three|1|2|3)\b|\blorem\s+ipsum\b|\bdolor\s+sit\s+amet\b|\bplaceholder\s+text\b|\bsample\s+content\b/gi;
const INSECURE = /^http:\/\/(?!(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])(?:[:/?#]|$))/i;
const ERROR_PAGE = /(?:^|\/)(?:[45]\d\d|error)\.html?$/i; // noindex is right on an error page, and it needs no canonical
const GENERIC_IMAGE = /^(?:(?:image|img|photo|pic|picture|hero|banner|screenshot|screen[-_]?shot|untitled|download|dsc|file)[-_. ]?\d*|\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]+)$/i;
// from Hallmark's gates (MIT)
const ABSOLUTE = /(?<![\w#-])(?:#000(?:000)?|#fff(?:fff)?|black|white|rgb\(\s*0[\s,]+0[\s,]+0\s*\)|rgb\(\s*255[\s,]+255[\s,]+255\s*\))(?![\w-])/i;
const COLOR_PROP = /^(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?(?:-color)?|outline(?:-color)?|fill|stroke|text-decoration-color|caret-color|accent-color)$/;
const REVEAL = /^(?:[\w-]*[-_])?(?:reveal|fade(?:-?in|-?up)?|animate[ds]?|aos|appear|in-?view|scroll-?(?:in|reveal)|slide-?in|will-?animate)(?:[-_][\w-]*)?$/i;
const CHROME_CLASS = /^(?:[\w-]*[-_])?(?:traffic-?lights?|window-?(?:controls|dots|buttons|bar|chrome)|browser-?(?:bar|chrome|header|frame|top|dots)|mac-?(?:dots|buttons|window)|fake-?(?:browser|window)|url-?(?:bar|pill))$/i;
const EYEBROW = /<(\w+)\b[^>]*\sclass\s*=\s*["'][^"']*(?<![\w-])(?:[\w-]*__)?(?:eyebrow|kicker|overline|pre-?title|pre-?heading|super-?title)(?:--[\w-]+)?(?![\w-])[^"']*["'][^>]*>[\s\S]{0,240}?<\/\1\s*>\s*<h[1-6]\b/gi;
// from Checka11y.css (MIT), A11Y.css (MIT) and stylelint-a11y (MIT)
const GENERIC_ALT = /^(?:image|img|graphic|photo|photograph|picture|pic|drawing|painting|artwork|logo|icon|bullet|button|arrow|more|spacer|blank|chart|table|diagram|graph|screenshot|placeholder|untitled)(?:\s*\d+)?$|\.(?:png|gif|jpe?g|svg|bmp|webp|avif)$|(?:^|\s)(?:image|graphic|logo)$|^(?:graphic of|image of|picture of|photo of|logo of|logo for|bullet)\b/i;
const OBSOLETE = /^(?:applet|acronym|bgsound|dir|frame|frameset|noframes|isindex|listing|nextid|noembed|plaintext|rb|rtc|strike|xmp|basefont|big|blink|center|font|marquee|multicol|nobr|spacer|tt|keygen|menuitem)$/;
const WIDGET_ROLE = /^(?:tab|menuitem|menuitemcheckbox|menuitemradio|option|radio|gridcell|treeitem|row|cell)$/i;
const PLACEHOLDER_HOSTS =/(?:images\.)?unsplash\.com|placehold\.co|placeholder\.com|placekitten\.com|picsum\.photos/i;

// From the de-slop and Text guidelines.
const STOCK_FONTS = ['inter', 'geist', 'space grotesk', 'plus jakarta sans', 'manrope', 'outfit', 'poppins', 'montserrat', 'satoshi', 'general sans', 'clash display'];
// "harness" counts only as a verb ("harness the power of"): the noun is a test harness, which benchmark docs
// mention all the time.
export const SLOP = /\b(?:seamless(?:ly)?|empower(?:s|ed|ing|ment)?|unlock(?:s|ed|ing)?|leverag(?:es|ed|ing)|leverage\s+(?:the|your|our|their|its|this|these|ai|data)|elevat(?:e|es|ed|ing)|streamlin(?:e|es|ed|ing)|cutting[- ]edge|game[- ]chang(?:er|ers|ing)|transformative|harness(?:ed|ing)\b|harness(?:es)?\s+(?:the|your|our|their|its|this|these|ai|data)|unleash(?:es|ed|ing)?|revolutioni[sz](?:e|es|ed|ing)|delv(?:e|es|ed|ing)|a new era of|pivotal moment|say goodbye to|we['’]?ve got you covered|everything you need to|all in one place|whether you['’]?re an? (?:\w+ )?(?:beginner|developer|founder|startup|freelancer|creator|team|business|small business|seasoned|professional|student|marketer|designer|enterprise|solo))\b|\bit['’]?s not just\b[^.!?<]{1,80}?,\s*it['’]?s\b/gi;
const HEDGE = /\b(?:basically|essentially|it['’]?s worth noting|of course)\b/gi;
const DASH = /—|―|&mdash;|&#8212;|&#x2014;|&horbar;|(?<=\s)(?:–|&ndash;|&#8211;)(?=\s)/gi;
const HEADLINE = /^h[12]\b|hero|display|headline|title/i;
// a headline rule is one whose target (the last part of the selector) is a headline: ".card__title" is, ".card__title span" is not
const isHeadline = (sel) => sel.split(',').some((part) => HEADLINE.test(part.trim().split(/[\s>+~]+/).pop() || ''));
const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded',
  '-apple-system', 'blinkmacsystemfont', 'inherit', 'initial', 'unset', 'revert', 'emoji', 'math', 'fangsong']);

// From unslop-anything's detect.js (MIT).
const OOPS = /\b(?:wh)?oops\b|something went wrong/gi;
// From genjutsu's audit.py tells (MIT): tell-numbered-eyebrow and tell-scroll-cue. A numbered label is a 0-padded
// number, a separator and a word ("01 · Select ECU", "02 / About you"); a date such as 01/02/2024 has no word after.
const EYEBROW_NUM = /(?<![\w.,:/])0([1-9])\s*(?:[\u00b7\u2022/|\u2014\u2013]|-\s)\s*(?=[A-Za-z])/g;
// the cue is the whole text of its element, so "scroll down to the settings" in a docs paragraph is left alone
const SCROLL_CUE = /\b(?:scroll(?:\s+down)?(?:\s+to\s+(?:explore|discover|begin|start|continue|see\s+more|learn\s+more)|\s+for\s+more)|scroll\s+down|swipe\s+up)\b(?:\s*[\u2193\u2304\u25bc\u02c5.!])*/gi;
/* numbered-eyebrow and scroll-cue, on the visible text v of a page or component (same positions as source) */
export function stockCues(source, v, add) {
  const nums = [...v.matchAll(EYEBROW_NUM)];
  if (new Set(nums.map((m) => m[1])).size >= 2) add('numbered-eyebrow', nums[0].index, `${nums.length} numbered labels, first ${v.slice(nums[0].index, nums[0].index + 30).trim()}`);
  for (const m of v.matchAll(SCROLL_CUE)) {
    const before = source.slice(0, m.index).trimEnd(), after = source.slice(m.index + m[0].length).trimStart();
    if (/>$/.test(before) && /^</.test(after)) add('scroll-cue', m.index, m[0].trim());
  }
}
// from ai-deslop's honesty gate (MIT)
export const URGENCY = /\b\d+ (?:people|others|users|customers|shoppers) (?:are )?(?:viewing|watching|looking at|booked|bought)\b|\bonly \d+ (?:spots?|seats?|slots?|places?|left|remaining)\b|\b(?:spots?|seats?) (?:are )?(?:left|filling fast)\b|\bselling fast\b|\blimited[- ]time offer\b|\boffer ends (?:soon|today|tonight|in)\b|\bhurry[,!]|\bact now\b/gi;
export const PROOF = /\u2605{4,}|\bas (?:seen|featured) (?:on|in)\b|\baward[- ]winning\b|\bSOC ?2(?: Type (?:I|II|1|2))?(?: compliant| certified)?\b|\bHIPAA[- ]compliant\b|\bISO ?27001(?: certified)?\b|\bPCI[- ]DSS(?: compliant)?\b|\bGDPR[- ]compliant\b|\b(?:bank|military)[- ]grade (?:security|encryption)\b/gi;
export const CLAIM = /\b(?:trusted|loved|used) by (?:over |more than )?[\d,.]+\s*[kKM]?\+?\s*(?:[A-Za-z]+\s+)?(?:teams|companies|developers|users|customers|people|businesses)\b|\bjoin (?:over |more than )?[\d,.]+\s*[kKM]?\+?\s+(?:[A-Za-z]+\s+)?(?:teams|companies|developers|users|customers|people|businesses|others|creators)\b/gi;
const TIMING = /^(?:ease(?:-in-out|-in|-out)?|linear(?:\([^)]*\))?|step-start|step-end|(?:cubic-bezier|steps)\([^)]*\)|normal|allow-discrete|-?\d*\.?\d+m?s)$/i;
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const CARD = /^(?:[a-z0-9]+(?:-|__))*card$/i; // "card", "price-card", "lime__card"; not "card__body"
const loops = (v) => /(?<![\w-])infinite(?![\w-])/i.test(v);

// From review-animations/STANDARDS.md and mobile-native in Emil Kowalski's skills (MIT).
const SCALE_ZERO = /(?<![\w-])scale\(\s*0(?:\.0+)?\s*(?:,\s*0(?:\.0+)?\s*)?\)|scale3d\(\s*0(?:\.0+)?\s*,\s*0(?:\.0+)?\s*,/i;
const EASE_IN = /(?<![\w-])ease-in(?![\w-])/i;
const CONTROL = /^(?:a|button|input|select|textarea)(?![\w-])|btn|button|link|tooltip|dropdown|popover|(?<![\w])tabs?(?![\w])|toggle|switch|chip/i;
const PANEL = /menu|drawer|modal|dialog|sheet|toast|overlay/i;
const msOf = (t) => { const m = /^(-?\d*\.?\d+)(ms|s)$/i.exec(t); return m ? (m[2].toLowerCase() === 's' ? +m[1] * 1000 : +m[1]) : null; };
const layersOf = (v) => v.split(/,(?![^(]*\))/).map((l) => l.trim().split(/\s+(?![^(]*\))/));
// the most a selector's targets allow: 500ms when any target is a panel, else 300ms for a control, else no limit
const motionLimit = (sel) => {
  let limit = null;
  for (const part of sel.split(',')) {
    const target = (part.trim().split(/[\s>+~]+/).pop() || '').replace(/::?[\w-]+(?:\([^)]*\))?/g, '');
    if (PANEL.test(target)) return 500;
    if (CONTROL.test(target)) limit = 300;
  }
  return limit;
};
/* a color as [hue, saturation, lightness, alpha] (0 to 1), from hex, rgb() or hsl(); null for anything else */
function colorOf(c) {
  c = c.trim().toLowerCase();
  let r, g, b, a = 1;
  const hex = /^#([0-9a-f]{3,8})$/.exec(c);
  if (hex) {
    let h = hex[1]; if (h.length <= 4) h = [...h].map((x) => x + x).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); if (h.length === 8) a = parseInt(h.slice(6), 16) / 255;
  } else {
    const fn = /^(rgba?|hsla?)\(([^)]*)\)$/.exec(c); if (!fn) return null;
    const n = fn[2].split(/[\s,/]+/).filter(Boolean).map((x) => x.endsWith('%') ? parseFloat(x) / 100 : parseFloat(x));
    if (n.length < 3 || n.some(Number.isNaN)) return null;
    if (n.length > 3) a = n[3];
    if (fn[1].startsWith('hsl')) return [n[0] / 360, n[1] > 1 ? n[1] / 100 : n[1], n[2] > 1 ? n[2] / 100 : n[2], a];
    [r, g, b] = n.slice(0, 3).map((x, i) => fn[2].split(/[\s,/]+/).filter(Boolean)[i].endsWith('%') ? x : x / 255);
  }
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return [0, sat, l, a];
}
/* box-shadow and text-shadow layers: is any of them a colored glow (a blur of 8px or more, barely offset, in a strong color)? */
function glows(v) {
  for (const layer of v.split(/,(?![^(]*\))/)) {
    const color = (/(#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\([^)]*\))/i.exec(layer) || [])[1]; if (!color) continue;
    const lens = layer.replace(color, ' ').match(/-?\d*\.?\d+(?:px|rem|em)?(?=\s|$)/g) || [];
    const px = lens.map((x) => toPx(/[a-z]$/i.test(x) ? x : x + 'px') ?? 0);
    const [x = 0, y = 0, blur = 0] = px, k = colorOf(color);
    if (k && k[1] >= 0.4 && k[2] > 0.2 && k[2] < 0.85 && k[3] >= 0.25 && blur >= 8 && Math.abs(x) <= blur / 2 && Math.abs(y) <= blur / 2) return true;
  }
  return false;
}
/* contrast: a solid color as [r, g, b, a] in 0..1, or null when it is not a plain hex, rgb() or black/white */
function rgbOf(c) {
  c = c.trim().toLowerCase(); if (c === 'white') return [1, 1, 1, 1]; if (c === 'black') return [0, 0, 0, 1];
  const hex = /^#([0-9a-f]{3,8})$/.exec(c);
  if (hex) {
    let h = hex[1]; if (h.length <= 4) h = [...h].map((x) => x + x).join('');
    return h.length === 6 || h.length === 8 ? [0, 2, 4, 6].map((i) => (i < h.length ? parseInt(h.slice(i, i + 2), 16) / 255 : 1)) : null;
  }
  const m = /^rgba?\(([^)]*)\)$/.exec(c); if (!m) return null;
  const n = m[1].split(/[\s,/]+/).filter(Boolean); if (n.length < 3) return null;
  const v = n.map((x, i) => (x.endsWith('%') ? parseFloat(x) / 100 : i < 3 ? parseFloat(x) / 255 : parseFloat(x)));
  return v.some(Number.isNaN) ? null : [v[0], v[1], v[2], v[3] ?? 1];
}
const lum = (c) => c.slice(0, 3).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const BODY_TEXT = /^(?:body|p|li|td|dd|blockquote)$/i;
const isBodyText = (sel) => sel.split(',').some((part) => BODY_TEXT.test(part.trim().split(/[\s>+~]+/).pop() || ''));
// What sits above the page, where a border and a deep shadow both do a job
const FLOATING = /modal|dialog|popover|popup|pop-up|dropdown|drop-down|menu|tooltip|toast|snackbar|drawer|sheet|palette|overlay|notification|flyout|lightbox|autocomplete|suggestions|picker/i;
const castsWide = (v) => v.split(/,(?![^(]*\))/).some((layer) => {
  if (/\binset\b/i.test(layer)) return false;
  const [, y = 0, blur = 0] = (layer.replace(/(?<![a-z-])[a-z-]+\([^()]*(?:\([^()]*\)[^()]*)*\)|#[\da-f]+/gi, ' ').match(/-?\d*\.?\d+(?:px|rem|em)?(?![\w%])/g) || []).map(toPx);
  return y > 0 && blur >= 24;
});
const LAYOUT = /^(?:top|left|right|bottom|width|height|margin(?:-(?:top|right|bottom|left))?)$/;
// Size changes with no transform that does the same job: a progress bar's fill, and a panel that folds to height 0
const FILL_BAR = /progress|meter|gauge|(?:^|[-_.])(?:bar|level|confidence|severity)[\w-]{0,40}fill|fill[-_]?bar|bar[-_]?f(?:ill)?(?![\w-])/i;
const FOLD = /collaps|accordion|details-content/i;
const foldsOrFills = (sel, prop, v) => (/^(?:width|height)$/.test(prop) && (FILL_BAR.test(sel) || FOLD.test(sel)))
  || (prop === 'top' && /skip/i.test(sel)) // a skip link that drops in on focus
  || (prop === 'height' && KEYFRAME.test(sel) && /^0(?:px|%)?$|(?:accordion|collapsible|content)[\w-]{0,40}-height/i.test(v));
const KEYFRAME = /^(?:from|to|[\d.]+%)(?:\s*,\s*(?:from|to|[\d.]+%))*$/i;
const attr = (tag, name) => { const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag); return m ? (m[1] ?? m[2] ?? m[3]) : null; };
// fields a browser fills from the person's details; a game handle or nickname is not one of them
const FILLABLE = /(?:^|[\W_])(?:e-?mail|phone|tel|mobile|address|street|city|zip|postal|postcode|country|(?:first|last|full|given|family)[-_]?name)(?:$|[\W_])/i;
const isButton = (part) => { const last = part.trim().split(/[\s>+~]+/).pop() || ''; return /^button\b/i.test(last) || [...last.matchAll(/\.([\w-]+)/g)].some((c) => /(?:^|-)(?:button|btn|close|toggle)(?:--[\w-]+)?$/i.test(c[1])); };

const lifts = (prop, v) => (prop === 'transform' && /\bscale(?:3d)?\(\s*(?:1\.(?:0[2-9]|[1-9])|[2-9])|\btranslatey\(\s*-\s*\d|\btranslate(?:3d)?\(\s*[^,()]+,\s*-\s*\d/i.test(v))
  || (prop === 'scale' && /^(?:1\.(?:0[2-9]|[1-9])|[2-9])/.test(v.trim())) || (prop === 'translate' && /^\S+\s+-\s*\d/.test(v.trim()));

const blank = (s) => s.replace(/[^\n]/g, ' ');
/* The next four read a file once from start to end. The regular expressions they replace (<!--[\s\S]*?-->,
   ([^{}]*)\{([^{}]*)\}) started over at every "<!--" or character when the closing part never came, and a 2 MB file
   made to do that took the better part of an hour. */
const blankCssComments = (css) => { const e = css.lastIndexOf('*/') + 2; return e < 2 ? css : css.slice(0, e).replace(/\/\*[\s\S]*?\*\//g, blank) + css.slice(e); };
/* each part of a page that opens and closes: opening is what the pattern matched, inner and close are where its content
   starts and ends, end is after its closing tag or mark. opens: a g pattern for <!--, a CSS comment or a tag; the tag's
   name is group 1, or tag when every match is the same one. One that never closes is left out */
function* parts(text, opens, tag) {
  const never = new Set(); // what has no closing part from here on, so none is looked for again
  opens.lastIndex = 0;
  for (let m; (m = opens.exec(text));) {
    const name = tag ?? m[1]?.toLowerCase() ?? m[0], inner = m.index + m[0].length;
    if (!never.has(name)) {
      const closes = name === '<!--' ? /-->/g : name === '/*' ? /\*\//g : new RegExp(`</${name}\\s*>`, 'gi');
      closes.lastIndex = inner;
      const c = closes.exec(text);
      if (c) { yield { opening: m, at: m.index, inner, close: c.index, end: closes.lastIndex }; opens.lastIndex = closes.lastIndex; continue; }
      never.add(name);
    }
    opens.lastIndex = m.index + 1; // the next opening can sit inside this one's tag
  }
}
/* the elements a pattern opens, as matches of open + (content) + close: [whole, ...the opening's groups, content] */
const elements = (text, opens, tag) => Array.from(parts(text, opens, tag), (p) => Object.assign([text.slice(p.at, p.end), ...p.opening.slice(1), text.slice(p.inner, p.close)], { index: p.at }));
/* the text with each of those parts blanked, or with keepTags only their content */
function blankBlocks(text, opens, keepTags = false) {
  let out = '', done = 0;
  for (const p of parts(text, opens)) {
    const [a, b] = keepTags ? [p.inner, p.close] : [p.at, p.end];
    out += text.slice(done, a) + blank(text.slice(a, b)); done = b;
  }
  return out + text.slice(done);
}
/* a page without the < of any tag still open where it ends. No browser shows those, and every check for <a ...> or
   <img ...> would read to the end of the page from each one, looking for its > */
function noOpenTags(html) {
  const e = html.lastIndexOf('>') + 1, tail = html.slice(e);
  return tail.includes('<') ? html.slice(0, e) + tail.replace(/</g, ' ') : html;
}
/* each innermost { } block of a stylesheet: start (of its selector), open and end (its braces), and whether it sits in
   an @media that only applies where a pointer can hover */
function* cssBlocks(text) {
  const inside = []; // for each block still open: whether it is such an @media
  let hovers = 0, start = 0, open = -1, lead = 0; // open: the last {, when no brace came after it; lead: where its selector starts
  for (const { index: i, 0: brace } of text.matchAll(/[{}]/g)) {
    if (brace === '{') {
      const before = text.slice(start, i), at = before.search(/@media/i);
      const hover = at >= 0 && /\((?:any-)?(?:hover\s*:\s*hover|pointer\s*:\s*fine)\)/i.test(before.slice(at));
      inside.push(hover); hovers += hover;
      lead = start; open = i; start = i + 1;
      continue;
    }
    hovers -= inside.pop() ?? 0;
    if (open >= 0) yield { start: lead, open, end: i, hoverGated: hovers > 0 };
    open = -1; start = i + 1;
  }
}
export const clip = (s) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > 90 ? t.slice(0, 87) + '...' : t; };
/* a page made to be screenshotted, not served: html or body pinned to a fixed size in pixels (a 1200x630 share
   image template that a script renders to PNG). Phones, search engines and share cards never see it, so the page
   frame checks (viewport, title, description, canonical, og:image) leave it alone. */
export function renderCanvas(text) {
  const fixed = (decl) => /(?:^|[;\s{])width\s*:\s*\d{3,4}px/i.test(decl) && /(?:^|[;\s{])height\s*:\s*\d{3,4}px/i.test(decl);
  for (const s of elements(text, /<style\b[^>]*>/gi, 'style')) {
    const css = blankCssComments(s[1]);
    for (const { start, open, end } of cssBlocks(css)) {
      if (css.slice(start, open).split(',').some((sel) => /^(?:html|body|:root)$/i.test(sel.trim())) && fixed(css.slice(open + 1, end))) return true;
    }
  }
  const body = /<body\b[^>]*\sstyle\s*=\s*(["'])([^"']*)\1/i.exec(text);
  return Boolean(body && fixed(body[2]));
}

export function lineOf(file, at) {
  if (!file.starts) { file.starts = [0]; for (let i = 0; i < file.text.length; i++) if (file.text[i] === '\n') file.starts.push(i + 1); }
  let lo = 0, hi = file.starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (file.starts[mid] <= at) lo = mid; else hi = mid - 1; }
  return lo + 1;
}

/* CSS: rules as { file, sel, at, decls: [{ prop, value, v (vars resolved), at }] }, kept at their place in the file */
function splitDecls(body, at) {
  const out = []; let depth = 0, quote = null, start = 0;
  const push = (end) => {
    const piece = body.slice(start, end), colon = piece.indexOf(':');
    if (colon > 0) out.push({ prop: piece.slice(0, colon).trim().toLowerCase(), value: piece.slice(colon + 1).trim(), at: at + start + (piece.length - piece.trimStart().length) });
  };
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quote) { if (c === quote) quote = null; } else if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++; else if (c === ')') depth--;
    else if (c === ';' && depth <= 0) { push(i); start = i + 1; }
  }
  push(body.length);
  return out;
}
function collectCss(file, css, offset, list) {
  const text = blankCssComments(css);
  for (const { start, open, end, hoverGated } of cssBlocks(text)) {
    const raw = text.slice(start, open), lead = raw.length - raw.trimStart().length;
    list.push({ file, sel: raw.trim().replace(/\s+/g, ' '), at: offset + start + lead, decls: splitDecls(text.slice(open + 1, end), offset + open + 1), hoverGated });
  }
}
function gradients(v) {
  const out = [];
  for (const m of v.matchAll(/(?:repeating-)?(?:linear|radial|conic)-gradient\(/gi)) {
    let depth = 1, i = m.index + m[0].length;
    while (i < v.length && depth) { if (v[i] === '(') depth++; else if (v[i] === ')') depth--; i++; }
    out.push(v.slice(m.index, i));
  }
  return out;
}
const toPx = (v) => {
  if (!v) return null;
  const c = /^(?:clamp|min|max)\((.*)\)$/i.exec(v.trim()); if (c) { const parts = c[1].split(','); return toPx(parts[parts.length - 1].trim()); }
  const m = /^(-?\d*\.?\d+)(px|rem|em)$/i.exec(v.trim()); if (!m) return null;
  return m[2].toLowerCase() === 'px' ? +m[1] : +m[1] * 16;
};
const toEm = (v, fontPx) => { // letter-spacing as a share of the font size; null when it cannot be told
  const t = v.trim().toLowerCase(); if (t === 'normal' || t === '0') return 0;
  const m = /^(-?\d*\.?\d+)(em|px|rem)$/.exec(t); if (!m) return null;
  if (m[2] === 'em') return +m[1];
  return (m[2] === 'px' ? +m[1] : +m[1] * 16) / (fontPx || 16);
};
const firstFamily = (v) => { const f = v.split(',')[0].trim().replace(/^["']|["']$/g, '').toLowerCase(); return !f || f.includes('var(') ? null : f; };
const shorthandFamily = (v) => { const m = /(?:^|\s)[\d.]+(?:px|rem|em|%|pt|vw|vh)(?:\s*\/\s*[\w.%]+)?\s+(.+)$/i.exec(v); return m ? firstFamily(m[1]) : null; };

/* Text a reader sees: tags, scripts, styles and code blanked out in place, so positions still give line numbers */
function visibleText(html) {
  const s = blankBlocks(html, /<!--|<(script|style|pre|code|svg|template|textarea)\b/gi);
  return s.replace(/<[^>]*>/g, (tag) => {
    const b = blank(tag).split('');
    for (const k of tag.matchAll(/\s(?:alt|title|aria-label|placeholder|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const val = k[1] ?? k[2], start = k.index + k[0].length - val.length - 1;
      for (let i = 0; i < val.length; i++) b[start + i] = val[i];
    }
    return b.join('');
  });
}

const MAX_DEPTH = 200; // open tags kept while a page is read, the nearest ones: far deeper than real pages nest

// root (folder targets only): { robots: text of robots.txt or null, sitemap: whether a sitemap*.xml sits at the root }
export function lintSite(given, { root, requireReason = false, classWeights = [] } = {}) {
  const files = given.map((f) => (/\.html?$/i.test(f.path) ? { ...f, text: noOpenTags(f.text) } : f));
  const out = [], rules = [];
  const add = (id, file, at, snippet) => out.push({ severity: SITE_RULES[id][0], id, file: file ? file.path : null, line: file && at != null ? lineOf(file, at) : null, snippet: clip(snippet) });

  for (const f of files) {
    if (/\.css$/i.test(f.path)) { collectCss(f, f.text, 0, rules); continue; }
    for (const m of elements(f.text, /(<style\b[^>]*>)/gi, 'style')) collectCss(f, m[2], m.index + m[1].length, rules);
    for (const m of f.text.matchAll(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const body = m[1] ?? m[2];
      rules.push({ file: f, sel: '[style]', at: m.index + 1, inline: true, decls: splitDecls(body, m.index + m[0].length - body.length - 1) });
    }
  }

  /* custom properties, so that var(--x) is judged by what it holds */
  const tokens = new Map();
  for (const r of rules) for (const d of r.decls) if (d.prop.startsWith('--')) tokens.set(d.prop, d.value);
  const resolve = (v, depth = 0) => depth > 4 ? v : v.replace(/var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/g,
    (m, n, fb) => tokens.has(n) ? resolve(tokens.get(n), depth + 1) : fb != null ? resolve(fb.trim(), depth + 1) : m);
  for (const r of rules) for (const d of r.decls) d.v = resolve(d.value);

  /* the site as a whole, for the checks that one rule anywhere can answer */
  const siteText = files.map((f) => f.text).join('\n');
  const focusVisible = /:focus-visible/.test(siteText), calmMedia = /prefers-reduced-motion/.test(siteText);
  const transitionSeen = new Set(), layoutSeen = new Set(), absoluteSeen = new Set(), glass = [];
  const isTokenRule = (sel) => /^(?:html|:root)(?:\[[^\]]*\]|:not\([^)]*\))*(?:\s*,\s*(?:html|:root)(?:\[[^\]]*\]|:not\([^)]*\))*)*$/i.test(sel.trim());
  let motion = null;

  /* each declaration on its own: colors, gradients, placeholder images */
  for (const r of rules) for (const d of r.decls) {
    const lv = d.v.toLowerCase().trim();
    if ((d.prop === 'transition' || d.prop === 'transition-property') && !transitionSeen.has(r.file.path)) {
      const first = lv.split(/,(?![^(]*\))/)[0].trim().split(/\s+/);
      if (/(?<![\w-])all(?![\w-])/.test(lv) || (d.prop === 'transition' && first.length && first.every((t) => TIMING.test(t)))) { transitionSeen.add(r.file.path); add('transition-all', r.file, d.at, `${d.prop}: ${d.value}`); }
    }
    if (!layoutSeen.has(r.file.path) && ((KEYFRAME.test(r.sel) && LAYOUT.test(d.prop) && !foldsOrFills(r.sel, d.prop, d.value.trim()))
      || ((d.prop === 'transition' || d.prop === 'transition-property') && lv.split(/,(?![^(]*\))/).some((layer) => { const on = layer.trim().split(/\s+/)[0]; return LAYOUT.test(on) && !foldsOrFills(r.sel, on, ''); })))) {
      layoutSeen.add(r.file.path); add('layout-animation', r.file, d.at, `${r.sel} { ${d.prop}: ${d.value} }`);
    }
    if (((d.prop === 'transform' && SCALE_ZERO.test(lv)) || (d.prop === 'scale' && /^0(?:\.0+)?(?:\s+0(?:\.0+)?)?$/.test(lv)))) add('scale-from-zero', r.file, d.at, `${r.sel} { ${d.prop}: ${d.value} }`);
    if ((d.prop === 'transition' || d.prop === 'transition-timing-function') && EASE_IN.test(lv)) add('ease-in-transition', r.file, d.at, `${r.sel} { ${d.prop}: ${d.value} }`);
    if ((d.prop === 'transition' || d.prop === 'transition-duration') && !KEYFRAME.test(r.sel)) {
      const limit = motionLimit(r.sel);
      const longest = Math.max(0, ...layersOf(lv).map((tokens) => d.prop === 'transition' ? (tokens.map(msOf).find((x) => x != null) ?? 0) : (msOf(tokens[0]) ?? 0)));
      if (limit && longest > limit) add('slow-ui-motion', r.file, d.at, `${r.sel} { ${d.prop}: ${d.value} }`);
    }
    if (d.prop === 'z-index' && parseInt(lv, 10) >= 9999) add('huge-z-index', r.file, d.at, `${r.sel} { z-index: ${d.value} }`);
    if ((d.prop === 'box-shadow' || d.prop === 'text-shadow') && glows(d.v)) add('glow-shadow', r.file, d.at, `${r.sel} { ${d.prop}: ${d.value} }`);
    if (d.prop === 'text-align' && /^justify\b/.test(lv)) add('text-justify', r.file, d.at, `${r.sel} { text-align: ${d.value} }`);
    if ((d.prop === 'width' || d.prop === 'min-width') && /^100vw(?:\s*!important)?$/.test(lv)) add('vw-width', r.file, d.at, `${r.sel} { ${d.prop}: ${d.value} }`);
    if ((d.prop === 'transition' || d.prop === 'transition-timing-function') && !KEYFRAME.test(r.sel)) {
      for (const m of lv.matchAll(/cubic-bezier\(([^)]*)\)/g)) {
        const n = m[1].split(',').map((x) => parseFloat(x));
        if (n.length === 4 && [n[1], n[3]].some((y) => y > 1 || y < 0)) { add('bounce-easing', r.file, d.at, `${r.sel} { ${d.prop}: ${d.value} }`); break; }
      }
    }
    if ((d.prop === 'transition' || d.prop === 'transition-property') && !/^none\b/.test(lv)
      && (/(?<![\w-])outline(?:-(?:width|offset|style))?(?![\w-])/.test(lv) || /:focus/.test(r.sel))) add('focus-fade', r.file, d.at, `${r.sel} { ${d.prop}: ${d.value} }`);
    if (COLOR_PROP.test(d.prop) && !isTokenRule(r.sel) && !absoluteSeen.has(r.file.path) && ABSOLUTE.test(d.value.replace(/url\([^)]*\)/gi, ''))) {
      absoluteSeen.add(r.file.path); add('pure-black-white', r.file, d.at, `${r.sel} { ${d.prop}: ${d.value} }`);
    }
    if (!focusVisible && ((d.prop === 'outline' && /^(?:none|0+(?:\.0*)?(?:px|rem|em)?)$/.test(lv)) || (d.prop === 'outline-style' && lv === 'none') || (d.prop === 'outline-width' && /^0+(?:px)?$/.test(lv)))) add('focus-removed', r.file, d.at, `${r.sel} { ${d.prop}: ${d.value} }`);
    if ((d.prop === 'backdrop-filter' || d.prop === '-webkit-backdrop-filter') && lv !== 'none' && !glass.includes(r)) glass.push(r);
    if (!motion && ((d.prop === 'animation' || d.prop === 'animation-name') && lv !== 'none' && !/^none\b/.test(lv))) motion = { file: r.file, at: d.at, snippet: `${r.sel} { ${d.prop}: ${d.value} }` };
    const low = d.v.toLowerCase(); let purple = false;
    for (const g of gradients(low)) {
      if (PURPLE.some((h) => g.includes(h)) || /\b(?:purple|violet|indigo)\b/.test(g)) { add('purple-gradient', r.file, d.at, `${d.prop}: ${d.value}`); purple = true; break; }
      if ((BLUE.some((h) => g.includes(h)) || /\bblue\b/.test(g)) && (CYAN.some((h) => g.includes(h)) || /\b(?:cyan|aqua)\b/.test(g))) { add('trust-gradient', r.file, d.at, `${d.prop}: ${d.value}`); break; }
    }
    if (!purple && INDIGO.some((h) => low.includes(h))) add('ai-default-indigo', r.file, d.at, `${d.prop}: ${d.value}`);
    if (/url\(/.test(low) && PLACEHOLDER_HOSTS.test(low)) add('placeholder-image', r.file, d.at, `${d.prop}: ${d.value}`);
  }

  /* rules with the same selector read together: a selector may set caps in one place and tracking in another */
  const groups = new Map();
  for (const r of rules) {
    const key = r.inline ? r.file.path + '@' + r.at : r.sel;
    if (!groups.has(key)) groups.set(key, { sel: r.sel, decls: [] });
    groups.get(key).decls.push(...r.decls.map((d) => ({ ...d, file: r.file })));
  }
  const framed = []; // boxes with a hairline border under a wide soft shadow
  const families = new Map(), weights = new Set([400, ...classWeights]); // body text is 400 unless something says otherwise; Tailwind's font-* utilities count too
  for (const { sel, decls } of groups.values()) {
    const last = (...props) => { for (let i = decls.length - 1; i >= 0; i--) if (props.includes(decls[i].prop)) return decls[i]; return null; };
    const face = sel.startsWith('@font-face');
    const ff = decls.find((d) => (d.prop === 'font-family' || d.prop === 'font') && /instrument serif/i.test(d.v));
    if (ff && (/italic/i.test(ff.v) || decls.some((d) => d.prop === 'font-style' && /italic/i.test(d.v)))) add('instrument-serif-italic', ff.file, ff.at, `${sel} { ${ff.prop}: ${ff.value} }`);
    if (face) continue;

    const line = last('border'), cast = last('box-shadow');
    if (line && cast && /^1px\s+solid\b(?!\s+transparent)/i.test(line.v.trim()) && !FLOATING.test(sel) && !/:(?:hover|focus|active)/.test(sel)
      && !decls.some((d) => d.prop === 'position' && /fixed|absolute/i.test(d.v)) && castsWide(cast.v)) framed.push({ sel, line, cast });

    const fsDecl = last('font-size'), fontPx = fsDecl ? toPx(fsDecl.v) : null, ls = last('letter-spacing');
    const tt = last('text-transform');
    if (tt && /uppercase/i.test(tt.v)) {
      const ratio = ls ? toEm(ls.v, fontPx) : 0;
      if (ratio !== null && ratio < 0.06 - 1e-9) add('caps-tracking', tt.file, tt.at, `${sel} { text-transform: uppercase; letter-spacing: ${ls ? ls.value : 'none'} }`);
    }
    if (tt && /uppercase/i.test(tt.v) && (isHeadline(sel) || (fontPx || 0) >= 32)) {
      const lh = last('line-height'), lt = lh && lh.v.trim();
      const lead = !lt ? null : /^\d*\.?\d+$/.test(lt) ? +lt : /px$/i.test(lt) && fontPx ? toPx(lt) / fontPx : /%$/.test(lt) ? parseFloat(lt) / 100 : null;
      if (lead != null && lead > 0 && lead < 1 - 1e-9) add('caps-display-leading', lh.file, lh.at, `${sel} { text-transform: uppercase; line-height: ${lh.value} }`);
    }
    if (ls) {
      const ratio = toEm(ls.v, fontPx);
      if (ratio !== null && ratio <= -0.02 + 1e-9 && (isHeadline(sel) || (fontPx || 0) >= 32)) add('tight-headline-tracking', ls.file, ls.at, `${sel} { letter-spacing: ${ls.value} }`);
    }
    const clipText = decls.find((d) => (d.prop === 'background-clip' || d.prop === '-webkit-background-clip') && /\btext\b/i.test(d.v));
    if (clipText && decls.some((d) => d.prop.startsWith('background') && /gradient\(/i.test(d.v))) add('gradient-text', clipText.file, clipText.at, `${sel} { ${clipText.prop}: text }`);
    if (/:hover/.test(sel)) {
      const hovered = sel.split(',').filter((part) => /:hover/.test(part) && !/btn|button/i.test(part));
      const lift = decls.find((d) => lifts(d.prop, d.v.toLowerCase()));
      if (hovered.length && lift) add('hover-scale', lift.file, lift.at, `${hovered[0].trim()} { ${lift.prop}: ${lift.value} }`);
    }
    const anim = last('animation', 'animation-iteration-count');
    if (anim && loops(anim.v) && !/load|spin|skeleton|progress|busy/i.test(sel)) add('decorative-pulse', anim.file, anim.at, `${sel} { ${anim.prop}: ${anim.value} }`);
    const w = last('width'), h = last('height'), rad = last('border-radius'), bg = last('background', 'background-color');
    const wp = w ? toPx(w.v) : null, hp = h ? toPx(h.v) : null;
    if (wp && wp === hp && rad && bg) {
      const rv = rad.v.trim(), rp = toPx(rv), round = /%$/.test(rv) ? parseFloat(rv) >= 50 : rp != null && rp >= wp / 2;
      if (wp >= 3 && wp <= 12 && round) add('status-dot', w.file, w.at, `${sel} { width: ${w.value}; border-radius: ${rad.value} }`);
      const tint = colorOf((/(#[0-9a-f]{3,8}\b|(?:rgba|hsla)\([^)]*\))/i.exec(bg.v) || [])[1] || '');
      const centred = decls.some((d) => (d.prop === 'align-items' || d.prop === 'place-items' || d.prop === 'justify-content') && /center/i.test(d.v)) && decls.some((d) => d.prop === 'display' && /flex|grid/i.test(d.v));
      if (wp >= 32 && wp <= 64 && (rp || parseFloat(rv) > 0) && centred && (/color-mix\(/i.test(bg.v) || (tint && tint[3] < 0.35))) add('icon-tile', w.file, w.at, `${sel} { width: ${w.value}; background: ${bg.value} }`);
    }
    const bl = last('border-left'), br = last('border-radius');
    if (bl && br && /solid/i.test(bl.v) && +((/(\d*\.?\d+)px/.exec(bl.v) || [])[1] || 0) >= 2 && parseFloat(br.v) > 0) add('left-accent-card', bl.file, bl.at, `${sel} { border-left: ${bl.value}; border-radius: ${br.value} }`);

    const fg = last('color'), back = last('background-color', 'background');
    const a = fg && rgbOf(fg.v), b = back && rgbOf(back.v);
    if (a && b && a[3] === 1 && b[3] === 1) {
      const fw = last('font-weight'), big = (fontPx || 0) >= 24 || ((fontPx || 0) >= 18.66 && fw && /bold|[6-9]00/.test(fw.v)), ratio = contrast(a, b);
      if (ratio < (big ? 3 : 4.5)) add('low-contrast', fg.file, fg.at, `${sel} { color: ${fg.value}; ${back.prop}: ${back.value} } is ${ratio.toFixed(2)}:1`);
    }
    if (isBodyText(sel)) {
      if (fsDecl && /(?:px|rem)$/i.test(fsDecl.v.trim()) && fontPx != null && fontPx < 12) add('tiny-text', fsDecl.file, fsDecl.at, `${sel} { font-size: ${fsDecl.value} }`);
      const lh = last('line-height'), lt = lh && lh.v.trim();
      const ratio = !lt ? null : /^\d*\.?\d+$/.test(lt) ? +lt : /px$/i.test(lt) && fontPx ? toPx(lt) / fontPx : /%$/.test(lt) ? parseFloat(lt) / 100 : null;
      if (ratio != null && ratio > 0 && ratio < 1.3) add('tight-line-height', lh.file, lh.at, `${sel} { line-height: ${lh.value} }`);
    }
    const tall = decls.find((d) => (d.prop === 'height' || d.prop === 'min-height') && /(?<![\w.])100vh\b/i.test(d.v));
    if (tall && !decls.some((d) => /\b\d+(?:\.\d+)?[dsl]vh\b/i.test(d.v))) add('vh-height', tall.file, tall.at, `${sel} { ${tall.prop}: ${tall.value} }`);
    if (wp && hp && wp < 24 && hp < 24 && sel.split(',').some(isButton)
      && !decls.some((d) => /^padding/.test(d.prop) && d.v.split(/\s+/).some((x) => (toPx(x) || 0) > 0))) add('small-target', w.file, w.at, `${sel} { width: ${w.value}; height: ${h.value} }`);

    for (const d of decls) {
      if (d.prop === 'font-family' || d.prop === 'font') {
        const fam = d.prop === 'font' ? shorthandFamily(d.v) : firstFamily(d.v);
        if (fam && !GENERIC.has(fam)) {
          if (!families.has(fam)) families.set(fam, { headline: null, base: null, any: d });
          const e = families.get(fam);
          if (isHeadline(sel) && !e.headline) e.headline = d;
          if (/^(?:html|body|:root|\*)$/i.test(sel) && !e.base) e.base = d;
        }
      }
      const w = d.prop === 'font-weight' ? d.v.trim() : d.prop === 'font' ? ((/^(?:italic\s+|oblique\s+)?(\d{3}|bold)\b/i.exec(d.v.trim()) || [])[1] || '') : '';
      if (/^\d{3}$/.test(w)) weights.add(+w); else if (/^bold$/i.test(w)) weights.add(700); else if (/^normal$/i.test(w)) weights.add(400);
    }
  }

  /* the site as a whole: typefaces and weights */
  const text = [...families.keys()].filter((f) => !/mono|code|courier|consol/i.test(f));
  if (text.length === 1) add('single-typeface', null, null, `every font-family is "${text[0]}"`);
  const headlineFaces = [...families].filter(([, e]) => e.headline);
  for (const [fam, e] of headlineFaces.length ? headlineFaces : [...families].filter(([, e]) => e.base)) {
    if (STOCK_FONTS.includes(fam)) { const d = e.headline || e.base; add('stock-display-font', d.file, d.at, `${fam} on headlines`); }
  }
  if (framed.length >= 3) add('border-wide-shadow', framed[0].cast.file, framed[0].cast.at, `${framed.length} boxes, first ${framed[0].sel} { border: ${framed[0].line.value}; box-shadow: ${framed[0].cast.value} }`);
  if (families.size && weights.size <= 3) add('few-weights', null, null, `weights used: ${[...weights].sort((a, b) => a - b).join(', ')}`);
  const faces = [...families.keys()].filter((f) => !/icon|awesome|symbols|glyph/i.test(f));
  if (faces.length > 3) { const d = families.get(faces[3]).any; add('too-many-families', d.file, d.at, `${faces.length} families: ${faces.join(', ')}`); }
  const stuck = new Map(), startingStyle = /@starting-style\b/.test(siteText);
  for (const r of rules) {
    if (r.inline || KEYFRAME.test(r.sel)) continue;
    const has = (prop, re) => r.decls.some((d) => d.prop === prop && re.test(d.v.trim()));
    // a header inside a dialog, menu or table sticks within its own scroll box, not the page's
    if (has('position', /^(?:-webkit-)?sticky$/i) && has('top', /^0(?:px|rem|em)?$/i) && !/dialog|dlg|modal|drawer|sheet|menu|popover|table|thead|(?<![\w-])th(?![\w-])/i.test(r.sel)) {
      const list = stuck.get(r.file.path) || []; if (!list.some((x) => x.sel === r.sel)) list.push(r); stuck.set(r.file.path, list);
    }
    if (startingStyle || /(?:^|[\s>+~(])(?:html)?\.(?:js|has-js|js-enabled)\b|\[data-js|\.no-js\b/i.test(r.sel)) continue;
    if (!(has('opacity', /^0(?:\.0+)?$/) || has('visibility', /^hidden$/i)) || r.decls.some((d) => /^animation/.test(d.prop))) continue;
    const targets = r.sel.split(',').map((part) => (part.trim().split(/[\s>+~]+/).pop() || '').replace(/::?[\w-]+(?:\([^)]*\))?/g, ''));
    if (targets.some((t) => [...t.matchAll(/\.([\w-]+)/g)].some((c) => REVEAL.test(c[1])))) add('hidden-until-js', r.file, r.at, `${r.sel} { opacity: 0 }`);
  }
  for (const list of stuck.values()) if (list.length > 1) add('double-sticky', list[1].file, list[1].at, `${list[0].sel} and ${list[1].sel} both stick at top: 0`);
  if (!calmMedia) {
    if (!motion) for (const f of files) { const k = /@keyframes\b/.exec(f.text); if (k) { motion = { file: f, at: k.index, snippet: '@keyframes' }; break; } }
    if (motion) add('reduced-motion', motion.file, motion.at, motion.snippet);
  }
  if (glass.length >= 3) add('glass-everywhere', glass[0].file, glass[0].at, `${glass.length} rules with backdrop-filter, first ${glass[0].sel}`);
  const sticky = rules.filter((r) => !r.inline && !r.hoverGated && /:hover/.test(r.sel) && r.decls.length);
  if (sticky.length) add('sticky-hover', sticky[0].file, sticky[0].at, `${sticky.length} hover rule${sticky.length > 1 ? 's' : ''} outside @media (hover: hover), first ${sticky[0].sel}`);

  /* fonts and image sizes set in CSS, read rule by rule (each @font-face stands alone) */
  const sizedClasses = new Set(), sizedParents = new Set(), hiddenBy = new Set(); let imgsSized = false;
  for (const r of rules) {
    // ".menu { visibility: hidden }": the element is out of the tab order until a script opens it
    if (r.decls.some((d) => (d.prop === 'visibility' && /^hidden$/i.test(d.v.trim())) || (d.prop === 'display' && /^none$/i.test(d.v.trim())))) {
      for (const part of r.sel.split(',')) { const end = part.trim().split(/[\s>+~]+/).pop() || ''; if (/^[.#][\w-]+$/.test(end)) hiddenBy.add(end); }
    }
    if (r.sel.startsWith('@font-face')) {
      const family = (r.decls.find((d) => d.prop === 'font-family') || { value: '' }).value;
      if (!r.decls.some((d) => d.prop === 'font-display')) add('font-display', r.file, r.at, `@font-face { ${family} }`);
      const src = r.decls.filter((d) => d.prop === 'src').map((d) => d.v).join(', ');
      if (/url\(/i.test(src) && !/woff2/i.test(src)) add('font-not-woff2', r.file, r.at, `@font-face { ${family}; src: ${src} }`); // local() alone downloads nothing
      continue;
    }
    const set = (p) => r.decls.some((d) => d.prop === p && !/^auto$/i.test(d.v.trim()));
    if (!(set('aspect-ratio') || (set('width') && set('height')))) continue;
    for (const part of r.sel.split(',')) {
      const steps = part.trim().split(/[\s>+~]+/), end = steps.pop() || '';
      if (/^img\b/i.test(end) && !end.includes('.')) {
        // "img" alone sizes every image; ".faces img" only the ones inside .faces
        if (!steps.length) imgsSized = true;
        for (const s of steps) for (const c of s.matchAll(/\.([\w-]+)/g)) sizedParents.add(c[1]);
      }
      for (const c of end.matchAll(/\.([\w-]+)/g)) sizedClasses.add(c[1]);
    }
  }
  const titles = new Map(), descriptions = new Map();
  const note = (map, key, entry) => { if (!map.has(key)) map.set(key, []); map.get(key).push(entry); };
  const norm = (s) => s.replace(/\s+/g, ' ').trim();

  /* http:// in CSS url() and @import. Browsers treat localhost as secure, so it is left alone. */
  const insecureCss = (f, text) => {
    for (const m of text.matchAll(/(?:url\(\s*|@import\s+)["']?(http:\/\/[^"')\s;]+)/gi)) if (INSECURE.test(m[1])) add('mixed-content', f, m.index, m[0]);
  };
  for (const f of files) {
    if (/\.css$/i.test(f.path)) insecureCss(f, blankCssComments(f.text));
    else if (/\.html?$/i.test(f.path)) insecureCss(f, blankBlocks(f.text, /<!--|\/\*|<(script)\b/gi));
  }

  /* links between pages are checked against the folder's files, on a website not built by a site generator */
  const linkRoot = root?.website && !root.generator && root.paths ? root : null;
  const multiPage = files.filter((f) => /\.html?$/i.test(f.path) && !ERROR_PAGE.test(f.path) && /<(?:html|head)\b/i.test(f.text)).length >= 2;

  /* the page itself: icons, images and the words a reader sees */
  for (const f of files) {
    if (!/\.html?$/i.test(f.path)) continue;
    const canvas = renderCanvas(f.text);
    for (const e of EMOJI) {
      if (!f.text.includes(e)) continue;
      const re = new RegExp(`<(?:h[1-6]|button|li)\\b[^>]*>[^<]*${e}|<\\w+\\b[^>]*class=["'][^"']*icon[^"']*["'][^>]*>[^<]*${e}`, 'giu');
      for (const m of f.text.matchAll(re)) add('emoji-icon', f, m.index, m[0]);
    }
    for (const m of f.text.matchAll(/\s(?:src|srcset|href|poster)\s*=\s*["']([^"']*)["']/gi)) if (PLACEHOLDER_HOSTS.test(m[1])) add('placeholder-image', f, m.index + 1, m[0]);
    for (const m of f.text.matchAll(/fonts\.googleapis\.com[^"'\s)]*Instrument\+Serif:ital/gi)) add('instrument-serif-italic', f, m.index, m[0]);
    const v = visibleText(f.text);
    const words = (re, id) => { for (const m of v.matchAll(re)) add(id, f, m.index, v.slice(Math.max(0, m.index - 35), m.index + m[0].length + 35)); };
    words(METRIC, 'invented-metric'); words(FILLER, 'filler-copy'); words(DASH, 'long-dash'); words(SLOP, 'slop-copy'); words(HEDGE, 'filler-words');
    words(OOPS, 'oops-error'); words(CLAIM, 'unverified-claim'); words(URGENCY, 'fake-urgency'); words(PROOF, 'proof-claim');
    stockCues(f.text, v, (id, at, snip) => add(id, f, at, snip));
    const dots = /[^\s\u00b7\u2022][^\u00b7\u2022\n]{0,40}?\s[\u00b7\u2022]\s[^\u00b7\u2022\n]{1,40}?\s[\u00b7\u2022]\s/.exec(v);
    if (dots) add('template-punctuation', f, dots.index, dots[0]);
    const quoted = [...v.matchAll(/"[A-Za-z][^"\n]{0,80}?[A-Za-z0-9.,!?]"/g)];
    if (quoted.length) add('straight-quotes', f, quoted[0].index, `${quoted.length} straight-quoted phrase${quoted.length > 1 ? 's' : ''}, first ${quoted[0][0]}`);
    // a shortened address or hash ("CA 6b7KQs...", ".../web/...") is a truncation mark, not prose
    const ellipses = [...v.matchAll(/(?<![./])\.\.\.(?!\.)/g)].filter((m) => !/(?:^|\s)(?=\S*\d)[A-Za-z0-9]{5,}$/.test(v.slice(Math.max(0, m.index - 40), m.index)));
    if (ellipses.length) add('three-dot-ellipsis', f, ellipses[0].index, `${ellipses.length} time${ellipses.length > 1 ? 's' : ''}: ${v.slice(Math.max(0, ellipses[0].index - 30), ellipses[0].index + 3)}`);
    const html = blankBlocks(f.text, /<!--|<(script|style|template)\b/gi);
    for (const m of html.matchAll(/<img\b[^>]*>/gi)) if (!/\salt(?:\s*=|(?=[\s/>]))/i.test(m[0])) add('img-no-alt', f, m.index, m[0]);
    for (const m of elements(html, /<(h[1-3])\b[^>]*>/gi)) {
      const it = /<(em|i)\b[^>]*>([^<]{1,40})<\/\1\s*>|<span\b[^>]*(?:\sclass\s*=\s*["'][^"']*(?<![\w-])(?:italic|ital|it)(?![\w-])[^"']*["']|\sstyle\s*=\s*["'][^"']*font-style\s*:\s*italic)[^>]*>([^<]{1,40})<\/span\s*>/i.exec(m[2]);
      if (!it) continue;
      const rest = m[2].replace(it[0], ' ').replace(/<[^>]*>/g, ' ').trim().split(/\s+/).filter((w) => /\w/.test(w));
      if (rest.length >= 2) add('italic-word-heading', f, m.index, m[0]);
    }
    for (const m of html.matchAll(/<video\b[^>]*>/gi)) if (/\sautoplay(?:[\s=/>]|$)/i.test(m[0]) && !/\smuted(?:[\s=/>]|$)/i.test(m[0])) add('autoplay-unmuted', f, m.index, m[0]);
    for (const m of html.matchAll(/<(svg|canvas)\b([^>]*)>([\s\S]{0,400})/gi)) {
      const a = m[2];
      if (/\saria-hidden\s*=\s*["']?true|\saria-label(?:ledby)?\s*=\s*["'][^"']*\S|\srole\s*=\s*["']?(?:presentation|none)|\shidden(?:[\s=/>]|$)|display\s*:\s*none/i.test(a)) continue;
      if (m[1].toLowerCase() === 'svg' && (/^\s*<title\b/i.test(m[3]) || /^\s*(?:<defs\b|<symbol\b)/i.test(m[3]) || /\swidth\s*=\s*["']?0\b/i.test(a))) continue;
      if (m[1].toLowerCase() === 'canvas' && /^[^<]*\w[\s\S]*?<\/canvas/i.test(m[3])) continue; // fallback text inside names it
      add('svg-no-label', f, m.index, `<${m[1]}${a}>`);
    }
    const chrome = [...html.matchAll(/\sclass\s*=\s*["']([^"']*)["']/gi)].find((m) => m[1].split(/\s+/).some((c) => CHROME_CLASS.test(c)));
    if (chrome) add('browser-chrome', f, chrome.index, chrome[0]);
    for (const m of html.matchAll(EYEBROW)) add('eyebrow-label', f, m.index, m[0].slice(0, m[0].search(/<h[1-6]\b/i)));
    for (const m of html.matchAll(/<(a|button)\b[^>]*>([^<]*[A-Za-z][^<]*?)\s*(?:\u2192|-&gt;|->|&rarr;|\u203a|\u00bb|\u2197)\s*<\/\1\s*>/gi)) add('template-punctuation', f, m.index, m[0]); // a back link's leading arrow is navigation, not a tell
    for (const m of html.matchAll(/<meta\b[^>]*name\s*=\s*["']viewport["'][^>]*>/gi)) if (/user-scalable\s*=\s*(?:no|0)\b|maximum-scale\s*=\s*1(?:\.0+)?(?![\d.])/i.test(m[0])) add('zoom-disabled', f, m.index, m[0]);
    for (const m of html.matchAll(/<(div|span|li|td|tr|img|a|article|section|h[1-6]|p|header|footer|figure|i|svg)\b[^>]*\sonclick\s*=[^>]*>/gi)) {
      if (m[1].toLowerCase() === 'a' && /\shref\s*=/i.test(m[0])) continue;
      if (/\srole\s*=\s*["']?(?:button|link|checkbox|menuitem|option|radio|switch|tab)\b/i.test(m[0]) && /\stabindex\s*=/i.test(m[0])) continue;
      add('clickable-div', f, m.index, m[0]);
    }
    for (const m of html.matchAll(/<(button|a)\b[^>]*>\s*(submit|click here|tap here)\s*<\/\1\s*>/gi)) add('vague-button', f, m.index, m[0]);
    for (const m of html.matchAll(/<input\b[^>]*\stype\s*=\s*["']?submit\b[^>]*>/gi)) if (!/\svalue\s*=/i.test(m[0]) || /\svalue\s*=\s*["']?submit["'\s>]/i.test(m[0])) add('vague-button', f, m.index, m[0]);
    const head = /<head\b/i.exec(html);
    if (head && !canvas && !/<meta\b[^>]*\sname\s*=\s*["']?viewport\b/i.test(html)) add('no-viewport', f, head.index, head[0]);
    for (const m of html.matchAll(/<meta\b[^>]*\s(?:property|name)\s*=\s*["']?(?:og:image(?::url|:secure_url)?|twitter:image(?::src)?)["'\s][^>]*>/gi)) {
      const c = (attr(m[0], 'content') || '').trim();
      if (c && !/^(?:https?:)?\/\//i.test(c) && !/[{}$%<]/.test(c)) add('relative-og-image', f, m.index, m[0]);
    }
    // a form a script handles (onsubmit, novalidate, a submit listener on the page) is checked by that script;
    // a GET form is a search or a filter, where an empty field is fine
    const scripted = /addEventListener\(\s*["']submit|\.onsubmit\s*=|\.on\(\s*["']submit|\.submit\(\s*function|\bfetch\(|XMLHttpRequest/.test(f.text);
    for (const m of elements(html, /<form\b([^>]*)>/gi, 'form')) {
      if (scripted || /\s(?:novalidate|onsubmit|x-on:submit|@submit|v-on:submit|hx-(?:post|get|put))\b|\srole\s*=\s*["']?search/i.test(m[1]) || /^get$/i.test(attr(m[1], 'method') || 'get')) continue;
      const fields = [...m[2].matchAll(/<(input|textarea)\b[^>]*>/gi)].filter((x) => x[1].toLowerCase() === 'textarea'
        || !/^(?:hidden|submit|button|reset|image|checkbox|radio|range|color|file|search)$/i.test(attr(x[0], 'type') || 'text'));
      if (fields.length < 2) continue;
      if (fields.some((x) => /\s(?:required|pattern|minlength|min|max|aria-required)(?:\s*=|[\s/>]|$)/i.test(x[0]) || /^(?:email|tel|url|number|date|datetime-local|month|week|time)$/i.test(attr(x[0], 'type') || ''))) continue;
      add('form-no-validation', f, m.index, `<form${m[1]}> with ${fields.length} unchecked fields`);
    }
    // a full page only: a component's template (Angular's, say) is not served at its own address
    if (linkRoot && /<(?:html|head|body)\b/i.test(html) && !linkRoot.notServed?.test(f.path) && !/^\uFEFF?---\r?\n/.test(f.text) && !/\{\{|\{%|<%|<\?php/.test(f.text)) {
      const seen = new Set();
      for (const m of html.matchAll(/<(a|img)\b[^>]*>/gi)) {
        const url = (attr(m[0], m[1].toLowerCase() === 'a' ? 'href' : 'src') || '').trim();
        if (!url || seen.has(url) || /^(?:[a-z][\w+.-]*:|\/\/|#|\?)/i.test(url) || /[{}$<>`\\]|%7b/i.test(url)) continue;
        seen.add(url);
        let clean = url.split(/[?#]/)[0];
        try { clean = decodeURI(clean); } catch { continue; }
        if (!clean) continue;
        const last = clean.replace(/\/+$/, '').split('/').pop(), ext = /\.[a-z0-9]{1,5}$/i.test(last);
        // in a one-page app, or a site with a server behind it, an address with no extension is a route
        if (!ext && (!multiPage || linkRoot.server)) continue;
        const bases = clean.startsWith('/') ? linkRoot.webRoots.map((w) => posix.normalize(w + clean.slice(1))) : [posix.normalize(posix.join(posix.dirname(f.path), clean))];
        if (bases.every((b) => b.startsWith('..'))) continue;
        const found = bases.some((b) => {
          const t = b.replace(/\/+$/, '');
          if (linkRoot.paths.has(t)) return true;
          if (ext) return false;
          return [`${t}.html`, `${t}.htm`, `${t}/index.html`, `${t}/index.htm`].some((v) => linkRoot.paths.has(v)) || t === '.' || t === '' || linkRoot.dirs.has(t);
        });
        if (!found) add('broken-link', f, m.index, m[0]);
      }
    }
    let level = 0;
    for (const m of html.matchAll(/<h([1-6])\b[^>]*>/gi)) { if (level && +m[1] > level + 1) add('heading-skip', f, m.index, `h${level} then ${m[0]}`); level = +m[1]; }
    for (const m of html.matchAll(/<[a-z][\w-]*\b[^>]*\sonpaste\s*=\s*(?:"[^"]*(?:return\s+false|preventDefault)[^"]*"|'[^']*(?:return\s+false|preventDefault)[^']*')[^>]*>/gi)) add('paste-blocked', f, m.index, m[0]);
    for (const m of elements(html, /<(button|a)\b([^>]*)>/gi)) {
      if (m[1].toLowerCase() === 'a' && attr(m[2], 'href') == null) continue;
      if (['aria-label', 'aria-labelledby', 'title'].some((n) => (attr(m[2], n) || '').trim())) continue;
      if (/<img\b[^>]*\salt\s*=\s*(?:"[^"]*\S[^"]*"|'[^']*\S[^']*')/i.test(m[3]) || /<title\b[^>]*>\s*\S/i.test(m[3]) || /\saria-label\s*=\s*["'][^"']*\S/i.test(m[3])) continue;
      // an empty element is left for a script to fill; only an icon with no words is reported
      if (/<[a-z]/i.test(m[3]) && !m[3].replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;|\s/g, '')) add('unnamed-control', f, m.index, m[0]);
    }
    const labelled = new Set([...html.matchAll(/<label\b[^>]*>/gi)].map((m) => attr(m[0], 'for')).filter(Boolean));
    let inLabel = 0;
    for (const m of html.matchAll(/<(\/?)(label|input|select|textarea|form)\b([^>]*)>/gi)) {
      const name = m[2].toLowerCase(), tag = m[0];
      if (name === 'label') { inLabel = Math.max(0, inLabel + (m[1] ? -1 : 1)); continue; }
      if (m[1]) continue;
      const type = (attr(tag, 'type') || (name === 'input' ? 'text' : name)).toLowerCase();
      const fill = [attr(tag, 'name'), attr(tag, 'id'), attr(tag, 'autocomplete')].filter(Boolean).join(' ');
      if (/^off$/i.test(attr(tag, 'autocomplete') || '') && (name === 'form' || /^(?:email|tel|password)$/.test(type) || FILLABLE.test(fill))) add('autocomplete-off', f, m.index, tag);
      if (name === 'form' || /^(?:hidden|submit|button|reset|image)$/.test(type)) continue;
      if (name === 'input' && type === 'text' && /(?:^|[\W_])(?:e-?mail|phone|tel|mobile)(?:$|[\W_])/i.test(fill)) add('input-type', f, m.index, tag);
      const id = attr(tag, 'id');
      if (!inLabel && !(id && labelled.has(id)) && !['aria-label', 'aria-labelledby', 'title'].some((n) => (attr(tag, n) || '').trim())) add('input-no-label', f, m.index, tag);
    }
    /* the page's frame: doctype, language, charset, title and description (full pages only, not fragments) */
    if (!canvas && (head || /<html\b/i.test(html))) {
      if (!/^﻿?\s*<!doctype html\b/i.test(html)) add('no-doctype', f, 0, html.slice(0, 60).trim() || '(empty)');
      const root = /<html\b[^>]*>/i.exec(html);
      if (root && !(attr(root[0], 'lang') || '').trim()) add('no-lang', f, root.index, root[0]);
      const cs = /<meta\b[^>]*(?:\scharset\s*=|http-equiv\s*=\s*["']?content-type)/i.exec(html);
      if (!cs || Buffer.byteLength(f.text.slice(0, cs.index)) > 1024) add('charset-missing', f, cs ? cs.index : head ? head.index : 0, cs ? 'meta charset after the first 1024 bytes' : 'no meta charset');
      const t = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html);
      if (!t || !norm(t[1])) add('no-title', f, t ? t.index : head ? head.index : 0, 'no <title>');
      else note(titles, norm(t[1]), { f, at: t.index });
      const d = /<meta\b[^>]*\sname\s*=\s*["']?description["'\s][^>]*>/i.exec(html), dv = d && norm(attr(d[0], 'content') || '');
      if (dv) note(descriptions, dv, { f, at: d.index });
      const can = /<link\b[^>]*\srel\s*=\s*["']?canonical["'\s][^>]*>/i.exec(html), og = /<meta\b[^>]*\sproperty\s*=\s*["']?og:url["'\s][^>]*>/i.exec(html);
      const cu = can && attr(can[0], 'href'), ou = og && attr(og[0], 'content'), bare = (u) => u.trim().replace(/\/+$/, '');
      if (cu && ou && bare(cu) !== bare(ou)) add('canonical-mismatch', f, can.index, `canonical ${cu}, og:url ${ou}`);
      // a redirect stub (meta refresh) is not a page for search, and an error page is not indexed
      const redirect = /<meta\b[^>]*http-equiv\s*=\s*["']?refresh\b/i.test(html), errorPage = ERROR_PAGE.test(f.path);
      if (t && norm(t[1]) && !redirect && !errorPage) {
        const n = norm(t[1]).replace(/&(?:#\d+|#x[\da-f]+|\w+);/gi, '_').length;
        if (n < 30 || n > 60) add('title-length', f, t.index, `${n} characters: ${norm(t[1])}`);
      }
      const h1s = [...html.matchAll(/<h1\b/gi)];
      if (h1s.length !== 1 && !redirect) add('h1-count', f, h1s.length ? h1s[1].index : head ? head.index : 0, h1s.length ? `${h1s.length} <h1> elements` : 'no <h1>');
      if (!redirect && !errorPage) {
        if (!dv) add('no-description', f, head ? head.index : 0, 'no meta description');
        if (!can) add('no-canonical', f, head ? head.index : 0, 'no rel="canonical"');
        if (!/<meta\b[^>]*\sproperty\s*=\s*["']?og:image["'\s][^>]*>/i.test(html)) add('no-og-image', f, head ? head.index : 0, 'no og:image');
        for (const m of html.matchAll(/<meta\b[^>]*\sname\s*=\s*["']?(?:robots|googlebot|bingbot)["'\s][^>]*>/gi)) {
          if (/\bnoindex\b|\bnone\b/i.test(attr(m[0], 'content') || '')) add('noindex-left-on', f, m.index, m[0]);
        }
      }
    }
    for (const m of elements(f.text, /<script\b[^>]*\stype\s*=\s*["']?application\/ld\+json["']?[^>]*>/gi, 'script')) {
      try { JSON.parse(m[1]); } catch (e) { add('bad-json-ld', f, m.index, String(e.message)); }
    }
    for (const m of html.matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh\b[^>]*>/gi)) add('meta-refresh', f, m.index, m[0]);
    // what the page loads, not where it links: <a href> and rel="canonical" are fine over http
    const loads = blankBlocks(blankBlocks(f.text, /<!--/g), /<(script|style)\b[^>]*>/gi, true);
    for (const m of loads.matchAll(/<(img|script|iframe|source|video|audio|track|embed|object|input|link)\b[^>]*>/gi)) {
      const tag = m[0], name = m[1].toLowerCase();
      if (name === 'link' && !/(?:^|\s)(?:stylesheet|icon|apple-touch-icon|mask-icon|preload|modulepreload|manifest)(?:\s|$)/i.test(attr(tag, 'rel') || '')) continue;
      const urls = name === 'link' ? [attr(tag, 'href')] : name === 'object' ? [attr(tag, 'data')]
        : [attr(tag, 'src'), attr(tag, 'poster'), ...(attr(tag, 'srcset') || '').split(',').map((s) => s.trim().split(/\s+/)[0])];
      if (urls.some((u) => u && INSECURE.test(u.trim()))) add('mixed-content', f, m.index, tag);
    }
    for (const m of html.matchAll(/<iframe\b[^>]*>/gi)) if (!(attr(m[0], 'title') || '').trim() && !/\saria-hidden\s*=\s*["']?true/i.test(m[0])) add('iframe-no-title', f, m.index, m[0]);
    let firstImg = true;
    for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
      const src = (attr(m[0], 'src') || '').split(/[?#]/)[0], name = src.split('/').pop().replace(/\.[a-z0-9]+$/i, '');
      if (src && !/^data:/i.test(src) && GENERIC_IMAGE.test(name)) add('generic-image-name', f, m.index, m[0]);
      if (firstImg && /^lazy$/i.test(attr(m[0], 'loading') || '')) add('lazy-first-image', f, m.index, m[0]);
      firstImg = false;
    }
    for (const m of elements(html, /<(h[1-6])\b([^>]*)>/gi)) {
      // a heading a script fills (an id or data- hook, or aria-live) is left alone
      if (/\s(?:id\s*=|aria-live\s*=|data-[\w-]+(?:\s*=|\s|\/|$))/i.test(m[2]) || /<img\b[^>]*\salt\s*=\s*["'][^"']*\S/i.test(m[3]) || /\saria-label\s*=\s*["'][^"']*\S/i.test(m[2])) continue;
      if (!m[3].replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;|\s/g, '')) add('empty-heading', f, m.index, m[0]);
    }
    const ids = new Map(), refs = [];
    const open = []; /* elements still open: a card inside a card, focusable things inside aria-hidden, a link inside a button */
    let navs = 0, unnamedNav = null, newTabs = 0, firstNewTab = null;
    for (const m of html.matchAll(/<(\/?)([a-z][\w-]*)\b([^>]*)>/gi)) {
      const name = m[2].toLowerCase();
      if (m[1]) {
        const i = open.map((e) => e.name).lastIndexOf(name);
        if (i >= 0) { if (name === 'section' && !open[i].named) add('section-no-heading', f, open[i].at, open[i].tag); open.length = i; }
        continue;
      }
      // an <li>, <dt> or <dd> closes the one before it when its end tag is left out
      if (/^(?:li|dt|dd)$/.test(name) && open.length && /^(?:li|dt|dd)$/.test(open[open.length - 1].name)) open.pop();
      const parent = open[open.length - 1];
      if (parent && ((/^[ou]l$/.test(parent.name) && !/^(?:li|script|template)$/.test(name)) || (parent.name === 'dl' && !/^(?:dt|dd|div|script|template)$/.test(name)))) add('list-markup', f, m.index, `<${parent.name}> holds ${m[0]}`);
      const href = name === 'a' ? attr(m[3], 'href') : null, role = (attr(m[3], 'role') || '').trim();
      const interactive = (name === 'a' && href != null) || /^(?:button|select|textarea|details|label|iframe|embed)$/.test(name)
        || (name === 'input' && !/^hidden$/i.test(attr(m[3], 'type') || '')) || (/^(?:audio|video)$/.test(name) && /\scontrols(?:[\s=/>]|$)/i.test(m[3]));
      const host = open.find((e) => e.host);
      if (interactive && host) add('nested-interactive', f, m.index, `${m[0]} inside <${host.name}>`);
      const tabv = attr(m[3], 'tabindex');
      if (tabv != null && /^\s*[1-9]\d*\s*$/.test(tabv)) add('positive-tabindex', f, m.index, m[0]);
      const dir = attr(m[3], 'dir');
      if (dir != null && !/^(?:ltr|rtl|auto)$/i.test(dir.trim())) add('bad-dir', f, m.index, m[0]);
      if (/\saccesskey\s*=/i.test(m[3])) add('accesskey', f, m.index, m[0]);
      if (/^img$/i.test(role) && !/\saria-label(?:ledby)?\s*=\s*["'][^"']*\S|\saria-hidden\s*=\s*["']?true/i.test(m[3]) && name !== 'svg' && name !== 'img') add('role-img-no-name', f, m.index, m[0]);
      if (OBSOLETE.test(name)) add('obsolete-element', f, m.index, m[0]);
      if (name === 'u') add('underline-element', f, m.index, m[0]);
      if (name === 'a' && href != null && /^\s*(?:#|javascript:[^"']*)?\s*$/i.test(href) && !/\sdownload(?:\s*=|[\s/>]|$)/i.test(m[3])) add('link-as-button', f, m.index, m[0]); // a download link gets its address from a script
      if (name === 'button' && attr(m[3], 'type') == null && open.some((e) => e.name === 'form')) add('button-no-type', f, m.index, m[0]);
      if (/^(?:button|a|input)$/.test(name) && /(?:^|[\s_-])(?:is-)?disabled(?:$|[\s_-])/i.test((/\sclass\s*=\s*["']([^"']*)["']/i.exec(m[3]) || [])[1] || '')
        && !/\s(?:disabled|aria-disabled)(?:\s*=|[\s/>]|$)/i.test(m[3])) add('fake-disabled', f, m.index, m[0]);
      if (name === 'nav') { navs++; if (!unnamedNav && !/\saria-label(?:ledby)?\s*=\s*["'][^"']*\S/i.test(m[3])) unnamedNav = m; }
      if (name === 'img' || (name === 'input' && /^image$/i.test(attr(m[3], 'type') || ''))) {
        const alt = attr(m[3], 'alt');
        if (name === 'input' && alt == null) add('img-no-alt', f, m.index, m[0]);
        if (alt != null && alt.trim() && GENERIC_ALT.test(alt.trim()) && !/\saria-hidden\s*=\s*["']?true/i.test(m[3])) add('generic-alt', f, m.index, m[0]);
      }
      if (name === 'a' && href != null) {
        // the link's own words: its text up to </a>, plus any label or title
        const end = html.indexOf('</a', m.index), words = (html.slice(m.index + m[0].length, end < 0 ? undefined : end).replace(/<[^>]*>/g, ' ') + ' ' + (attr(m[3], 'aria-label') || '') + ' ' + (attr(m[3], 'title') || '')).toLowerCase();
        if (/^_blank$/i.test(attr(m[3], 'target') || '') && !/new (?:tab|window)|opens in|external/.test(words)) { newTabs++; firstNewTab ??= m; }
        const doc = /\.(pdf|docx?|xlsx?|pptx?)(?:[?#]|$)/i.exec(href.trim());
        if (doc && !new RegExp(`${doc[1].slice(0, 3)}|word|excel|powerpoint|download`, 'i').test(words)) add('doc-link-unannounced', f, m.index, m[0]);
      }
      const cls = (/\sclass\s*=\s*["']([^"']*)["']/i.exec(m[3]) || [])[1] || '', classes = cls.split(/\s+/).filter(Boolean), card = classes.some((t) => CARD.test(t));
      if (card && open.some((e) => e.card)) add('nested-cards', f, m.index, m[0]);
      if (name === 'img' && (attr(m[3], 'src') || attr(m[3], 'srcset'))) { // no source yet: a script fills and sizes it
        const style = attr(m[3], 'style') || '';
        const sized = (attr(m[3], 'width') && attr(m[3], 'height')) || /aspect-ratio/i.test(style) || (/(?:^|;)\s*width\s*:/i.test(style) && /(?:^|;)\s*height\s*:/i.test(style))
          || imgsSized || classes.some((c) => sizedClasses.has(c)) || open.some((e) => e.classes.some((c) => sizedParents.has(c)));
        if (!sized) add('img-no-size', f, m.index, m[0]);
      }
      const id = attr(m[3], 'id');
      if (id) { if (ids.has(id)) add('duplicate-id', f, m.index, `id="${id}" again`); else ids.set(id, m.index); }
      for (const a of ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']) for (const r of (attr(m[3], a) || '').split(/\s+/).filter(Boolean)) refs.push({ r, a, at: m.index, tag: m[0] });
      const silenced = /\saria-hidden\s*=\s*["']?true/i.test(m[3]);
      const gone = /\s(?:inert|hidden)(?:\s*=|[\s/>]|$)/i.test(m[3]) || classes.some((c) => hiddenBy.has('.' + c)) || (id != null && hiddenBy.has('#' + id));
      const tab = attr(m[3], 'tabindex'), type = (attr(m[3], 'type') || '').toLowerCase();
      const focusable = tab !== '-1' && (tab != null || (name === 'a' && attr(m[3], 'href') != null) || name === 'button' || name === 'select' || name === 'textarea'
        || name === 'iframe' || (name === 'input' && type !== 'hidden') || /\scontenteditable(?:\s*=\s*["']?(?:true|["'\s>]))?/i.test(m[3]));
      if (focusable && !gone && (silenced || open.some((e) => e.silenced)) && !open.some((e) => e.gone)) add('aria-hidden-focusable', f, m.index, m[0]);
      const hiddenHere = gone || silenced || open.some((e) => e.gone || e.silenced);
      if (tab === '-1' && !hiddenHere && !WIDGET_ROLE.test(role) && ((name === 'a' && href != null) || name === 'iframe'
        || (/^(?:button|select|textarea|input)$/.test(name) && !/\sdisabled(?:\s*=|[\s/>]|$)/i.test(m[3]) && !/^hidden$/i.test(type)))) add('tabindex-removed', f, m.index, m[0]);
      if (/^h[1-6]$/.test(name) || /^heading$/i.test(role)) { const sec = [...open].reverse().find((e) => e.name === 'section'); if (sec) sec.named = true; }
      if (!VOID.has(name) && !/\/\s*$/.test(m[3])) open.push({ name, card, classes, silenced, gone, at: m.index, tag: m[0],
        host: name === 'button' || (name === 'a' && href != null), named: /\saria-label(?:ledby)?\s*=\s*["'][^"']*\S/i.test(m[3]) });
      if (open.length > MAX_DEPTH) open.shift(); // each tag is checked against everything it sits in
    }
    if (navs > 1 && unnamedNav) add('unlabelled-navs', f, unnamedNav.index, `${navs} <nav> elements, first unnamed ${unnamedNav[0]}`);
    if (newTabs) add('new-tab-unannounced', f, firstNewTab.index, `${newTabs} link${newTabs > 1 ? 's' : ''}, first ${firstNewTab[0]}`);
    for (const x of refs) if (!ids.has(x.r)) add('broken-idref', f, x.at, `${x.a}="${x.r}" but no id="${x.r}"`);
  }
  for (const [map, id] of [[titles, 'duplicate-title'], [descriptions, 'duplicate-description']]) {
    for (const list of map.values()) for (const e of list.slice(1)) add(id, e.f, e.at, `same as ${list[0].f.path}`);
  }

  /* the site root: robots.txt, the sitemap, and the pages a launch needs. A root that is not a website (a library
     with HTML examples) gets none of these, apart from a robots.txt that blocks every crawler. */
  if (root) {
    const robots = root.robots != null ? { path: root.robotsPath || 'robots.txt', text: root.robots } : null;
    const site = root.website !== false;
    if (!robots && site && !root.robotsMade) add('robots-sitemap', null, null, 'no robots.txt');
    if (robots) {
      if (site && !/^\s*sitemap\s*:/im.test(robots.text)) add('robots-sitemap', robots, 0, 'robots.txt has no Sitemap: line');
      // a "User-agent: *" group (with any agents listed beside it) holding "Disallow: /"
      let star = false, inAgents = false;
      for (const m of robots.text.matchAll(/^[ \t]*([\w-]+)[ \t]*:[ \t]*([^#\r\n]*)/gm)) {
        const key = m[1].toLowerCase(), value = m[2].trim();
        if (key === 'user-agent') { star = inAgents ? star || value === '*' : value === '*'; inAgents = true; continue; }
        inAgents = false;
        if (star && key === 'disallow' && value === '/') add('noindex-left-on', robots, m.index, m[0].trim());
      }
    }
    if (!root.sitemap && site) add('robots-sitemap', null, null, 'no sitemap.xml');
    if (root.website) {
      const linked = (re) => files.some((f) => /\.html?$/i.test(f.path) && re.test(f.text));
      if (!root.favicon && !linked(/<link\b[^>]*\srel\s*=\s*["']?[^"'>]*\bicon\b/i)) add('no-favicon', null, null, 'no favicon file and no <link rel="icon">');
      if (!root.notFound && root.routes !== false) add('no-404-page', null, null, 'no 404.html, not-found page or catch-all route');
      const why = (x) => `${clip(x.what)} in ${x.file}`;
      const accounts = root.password ? why(root.password) : root.account ? why(root.account) : root.accountDep ? `${root.accountDep} in package.json` : null;
      const collects = root.personal ? why(root.personal) : root.tracker ? why(root.tracker) : root.trackerDep ? `${root.trackerDep} in package.json` : accounts;
      if (collects && !root.privacy) add('no-privacy-page', null, null, `collects data (${collects}) but has no privacy page or link`);
      if (accounts && !root.terms) add('no-terms-page', null, null, `has accounts or payments (${accounts}) but no terms page or link`);
      for (const img of root.heavyImages || []) out.push({ severity: SITE_RULES['heavy-image'][0], id: 'heavy-image', file: img.path, line: null, snippet: `${Math.round(img.size / 1024).toLocaleString('en-US')} KB` });
    }
  }

  /* kept on purpose: a tellsweep-ok comment (src/waivers.mjs) */
  const isKept = keeper(given, (id) => !!SITE_RULES[id], { lineOf, requireReason });
  const rank = { P0: 0, P1: 1, P2: 2 };
  return out.filter((x) => !isKept(x.file, x.id, x.line)).sort((a, b) => rank[a.severity] - rank[b.severity] || String(a.file).localeCompare(String(b.file)) || (a.line || 0) - (b.line || 0));
}

