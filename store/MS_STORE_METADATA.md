# MailTriage — Microsoft Store Metadata (EN)

> All user-visible store copy is English. Product name: **MailTriage**. Publisher: **LxStudio**.

## Identity

| Field | Value |
|---|---|
| Product name | MailTriage — Local customer email triage and reply drafts |
| Publisher | LxStudio |
| Category | Productivity |
| Age rating | Everyone (E) — no adult content, no data collection beyond local processing |
| Primary language | English (United States) |
| Price tier | Free with optional one-time Pro upgrade ($19 one-time) via Paddle (out-of-band) |

## PWABuilder inputs

| Field | Value |
|---|---|
| App URL | https://lm203688.github.io/mailtriage-lx/ |
| Web manifest URL | https://lm203688.github.io/mailtriage-lx/manifest.webmanifest |
| Package name | com.lxstudio.mailtriage |
| Publisher display name | LxStudio |
| Support URL | https://lm203688.github.io/mailtriage-lx/ |

## Short description (44 chars, limit 100)

> Local customer email triage and reply drafts

## Long description

Import email files (EML, CSV or pasted text) and let your own key triage them by intent, urgency and priority, then draft a reply in three tones. Copy or export the drafts and send from your own mailbox. No OAuth, no servers, no accounts, no telemetry.

**Everything is stored on your device.** No servers, no accounts, no telemetry. AI features use your own key (Google Gemini); requests go directly from your app to that provider — we are not in the middle.

**Free** — no account, no sign-up:
- Triage up to 20 emails per month + manual templates
- up to 20 AI triage runs per month

**Pro (one-time, via Paddle)**: Everything in Free, no monthly limits ($19 once).

**FAQ**

- **Does it connect to my mailbox?** No. v1 imports email files (EML or CSV) or pasted text. You send drafts from your own mailbox; we never connect or store your account.
- **Where are my emails stored?** On your device in IndexedDB. Nothing is uploaded to us; AI sends only the current email from your browser to your provider.
- **Does it use AI?** Optionally — triage and reply drafts with your own Gemini key. Requests go directly from your browser to Google; we are not in the middle.
- **What does Pro cost?** $19 one-time, no subscription.

## Keywords (8)

email, triage, customer support, reply, draft, inbox, small business, helpdesk

## Screenshots (1920×1080, English captions — CAPTURE ON A REAL DEVICE BEFORE SUBMITTING)

| File | Caption |
|---|---|
| `screenshots/01-shot1.png` | Import email files (.eml, CSV) or paste text — no mailbox connection |
| `screenshots/02-shot2.png` | AI triage: customer intent, urgency and priority |
| `screenshots/03-shot3.png` | Reply drafts in three tones (formal, friendly, urgent) |
| `screenshots/04-shot4.png` | Copy a draft or export the triage list as CSV |
| `screenshots/05-shot5.png` | You send from your own mailbox (v1 does not send email) |

## Icons

- 44×44 (store), 50×50, 120×120, 192×192, 512×512 (repo `icons/`, all generated at assembly).
- Design: product icon glyph, no text.

## Legal / privacy URLs (live)

- Privacy policy: https://lm203688.github.io/mailtriage-lx/pages/privacy.html
- Terms of service: https://lm203688.github.io/mailtriage-lx/pages/terms.html
- Refund policy: https://lm203688.github.io/mailtriage-lx/pages/refund.html

## Release notes

v1.0.0 initial release.

## Open item — out-of-band Paddle (O3)

The Pro upgrade is purchased through **Paddle** (out-of-band checkout), not Microsoft IAP. This path is validated live on PicPress Pro and TextLoom (both MSIX + out-of-band Paddle). If certification flags in-app payments, submit the free-tier store build and keep the PWA (with Paddle Pro) as the full version.
