# News in a Nutshell: how an edition is published

News in a Nutshell lives at `/news/`. The page reads two files and nothing else:

- `public/news/digest.json`: the articles.
- `public/news/perspectives.json`: the story groups that compare those articles.

The page layout, wording and scoring display stay as they are. A news update changes only these two files.

## Schedule

One edition a day, prepared just after midnight Eastern time. It covers up to 20 of the previous day's most prominent or most debated stories. The page marks an edition as delayed once it is more than 27 hours old.

## The two files

`digest.json`

```json
{
  "updatedAt": "2026-12-28T12:11:27.000Z",
  "editionDate": "2026-12-28",
  "articles": [
    {
      "title": "Headline as the publisher wrote it",
      "source": "Reuters",
      "category": "World",
      "published": "2026-12-28",
      "url": "https://...",
      "summary": "Two or three original sentences on what this report establishes."
    }
  ]
}
```

`perspectives.json`

```json
{
  "updatedAt": "same value as digest.json",
  "editionDate": "same value as digest.json",
  "groups": [
    {
      "id": "short-slug-2026-12-28",
      "title": "One neutral line naming the event",
      "category": "World",
      "articleUrls": ["https://...", "https://..."],
      "analysis": {
        "summary": "What happened, in plain words.",
        "sharedFacts": "What the linked reports agree on.",
        "differences": "Where their emphasis or evidence differs.",
        "unresolved": ["Open question", "Open question"],
        "contextToWatch": "What would settle those questions.",
        "confidence": "High | Moderate | Low"
      },
      "sourcePerspectives": [
        {
          "source": "Reuters",
          "articleUrl": "https://... (one of articleUrls)",
          "emphasis": "What this report foregrounds.",
          "adds": "What it adds that the others do not."
        }
      ],
      "analysisUpdatedAt": "same value as updatedAt",
      "popularity": 0,
      "controversy": 0,
      "scoreReason": "One or two sentences explaining both numbers."
    }
  ]
}
```

Categories in use: World, U.S., Politics, Business, Technology, Science, Health, Environment, Sports, Entertainment, Curious. Use the one that fits; do not invent new ones without need.

## Rules

1. **Every article is real and was read.** Open each link and read the report before writing about it. Never write a summary from a headline or a search snippet. If a page cannot be opened, leave that article out.
2. **Links are `https` and go to the article itself**, not a search page, a home page or a paywall notice. A wire report carried by another site is labelled that way, for example `Associated Press (via ABC News)`.
3. **Summaries are original.** Do not copy sentences from the publisher. Say what the report establishes and who said it. Keep claims that have not been confirmed marked as claims.
4. **Group only the same event.** Reports belong in one group when they describe the same identifiable event, not merely the same broad subject. Prefer two or three reports from different outlets. A group with one report is allowed; its analysis must say that no second independent account is included, and must not invent another side.
5. **Each article sits in exactly one group**, and every group's `articleUrls` appear in `digest.json`. Every listed article has its own entry in `sourcePerspectives` with both `emphasis` and `adds`.
6. **No more than 20 groups.** Choose for prominence and variety across categories, not for one subject.
7. **Ratings are editorial estimates from 0 to 100.** Popularity reflects how widely and prominently the story was covered. Controversy reflects documented disagreement about facts, legality or responsibility. `scoreReason` explains both. Do not infer political bias from a headline, and do not label an outlet's politics.
8. **Stay neutral.** Report what each side said and what evidence was shown. No opinion on parties, candidates or policies.
9. **Rolling seven days.** Remove any article whose `published` date is more than seven days before the edition date, and any group left with no articles. Carry forward earlier groups from the window only if they are still among the stories worth showing; when a carried story has new reporting, add the new article and rewrite the analysis.
10. **Timestamps match.** `updatedAt` is the same in both files and is the real time of this update. `editionDate` is the Eastern-time calendar date of the edition and is the same in both files. Every group in the edition gets `analysisUpdatedAt` equal to `updatedAt`.
11. **Names of companies and products are allowed in these two files**, because news stories name them. The site-wide copy check skips both.

## Check before publishing

```bash
node scripts/news-coverage-audit.mjs          # must print "pass": true
bun install --frozen-lockfile && bun run build # must finish without errors
node scripts/check-search-pages.mjs
```

The audit checks structure and freshness only. It does not check facts; rule 1 does.

Publish only when the audit passes. Commit the two files together with a message such as `Publish verified rolling seven-day news edition — 2026-12-30`, run `git pull --rebase origin main`, and push to `main`. Never force a push.

## Check after publishing

The site is published by `.github/workflows/deploy.yml`. A commit is not a published site. A few minutes after the push, confirm that the workflow run for the commit succeeded and that `https://randomcandyland.com/news/digest.json` shows the new `editionDate`. If the run failed, read the failing step and fix it or revert the commit.

If no trustworthy edition can be assembled, publish nothing and leave the previous edition in place. The page will say the update is delayed, which is accurate.
