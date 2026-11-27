# Docs

The PRD is the core document. It is kept as a shared doc rather than a file, so edits and comments live in one place:
https://claude.ai/artifact/1xDqkJtFKkBJBzPAuVaiKf

Sections 7 (functional requirements), 8 (alert matrix), 14 (data model) and 15 (API and events) are the contract
the code follows. When the code and the PRD disagree, decide which is right and update the other.

## Phase 0 decisions still open

- Expo dev build or bare React Native (depends on background location support)
- Background location plugin
- Map tile provider and routing provider (free tiers)
- Hosting for the server during tests
