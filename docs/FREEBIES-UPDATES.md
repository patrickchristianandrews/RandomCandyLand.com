# Things and Fun: how the catalog is updated

Things and Fun lives at `/freebies/`. It has two views:

- **Free & Cheap Things** (`/freebies/?view=things`): free samples, giveaways, free food offers, buy-one-get-one offers, free digital items, free trials and similar.
- **Free & Cheap Experiences** (`/freebies/?view=experiences`): free and cheap local events, attractions, comedy and movie tickets, and ongoing places worth a visit.

The page reads one file, `public/freebies/offers.json`. An update changes only that file. The page itself, its wording and its filters stay as they are.

## Schedule

Once a day, just after midnight Eastern time, at the same time as the news edition.

## The file

```json
{
  "updatedAt": "2026-12-30T05:09:52.000Z",
  "offers": [ { ...one listing... } ]
}
```

Every listing has these fields:

| Field | What goes in it |
|---|---|
| `id` | Lowercase words and hyphens, unique, ending in the end date when there is one (`brand-what-it-is-20270115`). Never change the id of a listing that stays; shared links use it. |
| `title` | Who and what, with the place first for local events and the dates or deadline in brackets. |
| `category` | One already in use. Things: Food, BOGO, Samples, Free samples, Giveaways, Food delivery, Digital games, Digital items, Promotional gifts, Subscriptions, Software, Rebates, Free after rebate, Discounts, Transportation, Travel. Experiences: Unique experiences, Events, Attractions, Events/Attractions, Comedy tickets, Movie tickets. |
| `brand` | The company, venue or organizer. |
| `description` | Two to four plain sentences: what it is, when, where, and what it costs. |
| `url` | The official page where a visitor claims the offer or reads the event details. `https` only. |
| `sourceUrl` | The official page that confirms the terms (rules page, calendar, announcement). `https` only. It may be the same as `url`. |
| `source` | A few words naming that source. |
| `costType` | Exactly one of: `No purchase`, `Giveaway / chance`, `Eligibility required`, `Purchase required`, `Free trial`, `Shipping required`. |
| `region` | Where it applies. For local events start with the city and state, for example `Richmond, VA`. For national offers say `United States` and any exclusions. |
| `expiration` | `YYYY-MM-DD` of the last valid day, or exactly `Ongoing`, `Not specified` or `While supplies last`. |
| `checkedAt` | `YYYY-MM-DD` (Eastern) of the day the official page was last opened and confirmed. |
| `status` | A short line such as `Active — ...`, `Upcoming — ...` or `Listed by city; confirm hours`. |
| `terms` | The conditions that matter: exact dates and times, address, limits, eligibility, codes, exclusions. |

Experiences also carry, when they apply:

| Field | What goes in it |
|---|---|
| `setting` | `indoor`, `outdoor`, `mixed` or `online`. The page uses it with the weather forecast. |
| `eventDates` | A list of the exact dates, for events on particular days. |
| `eventStart`, `eventEnd` | First and last day, for something that runs across a stretch of days. Always both. |
| `eventWeekdays` | Days of the week it is open, as numbers from 0 (Sunday) to 6 (Saturday). |
| `localSuggestion` | `true` for an ongoing place to visit with no end date (a free museum, a trail). These appear under "Unique things to do around town". |

The town filter recognizes these places from the words in `region`: Richmond metro (Richmond, Glen Allen, Chesterfield, Henrico, Mechanicsville), Virginia Beach, Washington DC, New York, Chicago, Orlando, Tampa and Irvine. Richmond and the rest of Virginia come first; keep them well stocked.

## Rules

1. **Confirm on the official page.** Open the company's, venue's or organizer's own page and read the terms before adding or keeping a listing. A deal blog, forum post or social post can point to an offer, but it is never the source. If the official page cannot be opened, or no longer shows the offer, the listing does not go in.
2. **Never invent or guess** a date, a price, a code, an address or a limit. If the official page does not state an end date, use `Not specified` and say so in `terms`.
3. **Be plain about cost.** Free means free. If a purchase, an app, an account, a membership, shipping or a chance draw is involved, `costType`, `description` and `terms` all say so.
4. **Remove what is over.** Delete listings whose `expiration`, `eventEnd` or last `eventDates` day has passed, and listings the official page shows as ended, sold out or cancelled. Do not keep them with an "Expired" label.
5. **Recheck what stays.** Each night recheck the listings ending within the next three days and the ones with the oldest `checkedAt`, at least 25 in all, and set `checkedAt` on each one confirmed. Nothing should go more than 14 days unchecked.
6. **Add what is new.** Look for new free things and new free or cheap experiences, with Richmond, Virginia Beach, Hampton Roads and Washington DC events for the coming two weeks first. Aim for at least five good additions a night when they exist; add none rather than pad.
7. **One listing per offer.** Search the file before adding. If the offer is already there, update it.
8. **Keep it suitable for a general audience.** No gambling, tobacco or vaping, or adult content.
9. **Write in your own words.** Do not copy the publisher's sentences.
10. **Names are allowed.** Listings may name companies, products and people as their official pages do; the site-wide copy check skips this file.
11. **Keep the file's shape.** Two-space indentation, real characters rather than escape codes, a final newline, and newest additions at the top of `offers`. Set `updatedAt` to the real time of the update.

## Check before publishing

```bash
node scripts/freebies-audit.mjs                 # must print "pass": true
bun install --frozen-lockfile && bun run build  # must finish without errors
```

The audit checks structure and dates only. It does not check that an offer is real; rule 1 does.

Publish only when the audit passes. Commit the one file with a message such as `Refresh verified freebies and local experiences — 2026-12-30`, run `git pull --rebase origin main`, and push to `main`. Never force a push.

## Check after publishing

The site is published by `.github/workflows/deploy.yml`. A commit is not a published site. A few minutes after the push, confirm that the workflow run for the commit succeeded. If it failed, read the failing step and fix it or revert the commit.

If nothing can be confirmed on a given night, remove what has expired, publish that, and add nothing.
