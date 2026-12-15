# Drums repo

Monorepo-style collection of independent drumming projects (web apps, widgets, possibly a native app). Primary target device is an iPad, so design for touch, large tap targets and both orientations.

## Conventions
- One project per sub-folder in `projects/`; each is self-contained with its own README.
- Shared code only goes in `shared/` once a second project actually needs it.
- Keep each project's tooling local to its folder (no root-level build setup unless needed).
- Prefer simple, dependency-light approaches (plain HTML/CSS/JS) unless a project's brief calls for more.
- Update the project table in the root README when adding or changing a project's status.

## Context
- Users: Dylan and Alice (drummers practising).
