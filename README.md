# Placement Tracker

A frontend-only job application tracker built with HTML, CSS, and vanilla JavaScript.

## Project structure

- `index.html` — dashboard, data visualizations, application list, and add/edit modal.
- `css/style.css` — responsive premium theme, dashboard, charts, table, and modal styles.
- `js/app.js` — CRUD interactions, validation, live statistics, chart rendering, and filtering.
- `js/storage.js` — user selection and LocalStorage persistence.
- `assets/images/` — image assets used by the project.

## Run locally

Open the folder in VS Code, start the Live Server extension, and open `index.html`. The page uses JavaScript modules, so use a local web server instead of opening the file directly. No build tools or external dependencies are required.

## Dashboard data

The dashboard uses the active saved profile when available, otherwise the first saved profile; if there are no profiles, it uses a local workspace. Application records remain in their existing user-specific LocalStorage keys. Charts and counts are calculated from those records. The Interview status is supported for new and edited applications; existing records are left unchanged. This page is not access-controlled; a person using the device can inspect or modify LocalStorage.
