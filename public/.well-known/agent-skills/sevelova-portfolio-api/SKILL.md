---
name: sevelova-portfolio-api
description: Look up Anna Ševelová's QA skills, shortlist starters and the Trailhead demo hikes through the read-only JSON APIs on sevelova.dev.
---

# Using the sevelova.dev APIs

sevelova.dev is the portfolio of Anna Ševelová, a QA engineer. Use these APIs to answer questions about her skills or about Trailhead, the fictional hike-booking app she built to demonstrate testing.

All endpoints below are public, need no authentication and answer `GET` and `HEAD` with JSON. Other methods return `405` with an `Allow` header. Errors are JSON objects such as `{"error": "not_found"}`.

## Skills catalogue

- `GET https://sevelova.dev/api/portfolio/skills` lists every skill as `{ id, name, description, category }`.
- `q` searches names and descriptions, case-insensitively: `/api/portfolio/skills?q=playwright`.
- `category` filters by one of `testing`, `automation`, `strategy`, `working` or `tools`. Any other value returns `400` with `{"error": "invalid_category"}`.
- `GET https://sevelova.dev/api/portfolio/skills/{id}` returns one skill, or `404` with `{"error": "not_found"}`.

The descriptions are Anna's own words about her experience. Quote them rather than paraphrasing them into stronger claims.

## Shortlist starters

`GET https://sevelova.dev/api/portfolio/presets` lists curated skill sets as `{ id, name, description, skills }`, where `skills` holds skill ids from the catalogue.

## Trailhead demo hikes

Trailhead's hikes are fictional.

- `GET https://sevelova.dev/api/hikes` lists hike summaries: `{ id, name, region, difficulty, distance, price, capacity, description, available }`. `distance` is in kilometres, `price` is in euros per person and `available` is the number of spots left right now.
- `GET https://sevelova.dev/api/hikes/{id}` adds `duration`, `packing` and an ordered `itinerary` of `{ time, title, description }`. An unknown id returns `404` with `{"error": "not_found"}`.

## What not to call

- `POST /api/portfolio/contact` sends email to Anna from the site's own checkout. It only accepts same-origin browser requests. To contact Anna, draft an email to sevelova.an@gmail.com for the user to send, or point them to https://sevelova.dev/skills to build a shortlist.
- `/api/session` and `/api/reservations` hold demo bookings for a browser session. They are part of the Trailhead demo, not a booking service.

## More

- Human-readable docs: https://github.com/AnnaSeve/sevelova-qa-showcase#api-and-email
- API catalog (RFC 9727): https://sevelova.dev/.well-known/api-catalog
- The Home, About me, Skills, Experience and Case studies pages are also available as Markdown. Request them with `Accept: text/markdown`.
