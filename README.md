# Housing Assessment Workspace

A local-first prototype workspace for housing casework review. It is built with Next.js 15, TypeScript, Prisma, and SQLite.

## Safety Warning

This is a local prototype/workspace. It must not be used for live council decisions without policy, legal, and officer validation. AI output is draft fact extraction only and is not a final decision.

## Features

- Local case records stored in SQLite.
- Simple local connection and banding workflow using configurable placeholder policy values.
- Evidence checklist suggestions from the active policy configuration.
- Draft AI fact extraction with officer-review language.
- Neutral email generation from approved assessment data.

## Policy Configuration

Policy-facing thresholds and wording live in `lib/policy/policyConfig.ts`.

The generic default policy includes:

- authority and scheme names
- residence, family, and employment thresholds
- allowed family relationship labels
- band labels
- evidence wording
- email footer/policy reference text

The default policy is intentionally generic. It is not a council policy implementation and does not include a real council policy pack.

## Quick Start

```bash
npm ci
npm run test:run
npm run dev
```

Open `http://localhost:3000`.

## Development Commands

```bash
npm run dev
npm run build
npm run lint
npm run test:run
npx prisma migrate dev
npx tsx scripts/seed.ts
```

## AI Extraction

AI extraction returns draft facts only:

- applicant claimed facts
- evidenced facts
- missing information
- source snippets
- confidence
- notes for officer review

Missing numbers must be `null` unless zero is explicitly evidenced. AI extraction must not make eligibility, local connection, or banding decisions.

## Important Limitations

- This is not a universal housing allocation engine.
- The default policy values are placeholders for local review workflows.
- Generated emails are drafts and require officer review before use.
- Any operational deployment requires validated policy configuration, legal review, privacy review, and officer sign-off.

## License

MIT License.
