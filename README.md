# Drums

A collection of small drumming projects: web apps, widgets and (eventually) a native app, mostly aimed at iPad use.

Each project lives in its own sub-folder under `projects/` and is self-contained (its own README, dependencies and build). Anything genuinely reusable across projects goes in `shared/`.

## Layout

```
projects/
  practice-tasks-widget/   Widget for capturing Dylan and Alice's drumming practice tasks
shared/                    Code/assets reused by more than one project (empty for now)
```

## Projects

| Project | Status | Description |
| --- | --- | --- |
| [practice-tasks-widget](projects/practice-tasks-widget) | [Live](https://dylancolinowen.github.io/drums-ipad-apps/projects/practice-tasks-widget/) | iPad Home Screen web app: daily practice checklist for Dylan and Alice, fed by a Google Sheet |

## Adding a project

1. Create `projects/<kebab-case-name>/` with its own `README.md` (purpose, how to run, status).
2. Add a row to the table above.

The repo is published with GitHub Pages from `main`, so every project folder with an `index.html` is served at `https://dylancolinowen.github.io/drums-ipad-apps/projects/<name>/`.
