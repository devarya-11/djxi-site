# Editing the site

Everything you'll want to change without touching layout code lives in `src/content/`. Each file is checked when the site builds. If something is misspelt or missing, the build stops and names the file and the field, so a broken page never ships.

To see your change, run `pnpm dev` and open http://localhost:4321.

Look for `[CONFIRM]` notes in these files. Each one marks a fact the site still needs from you. Until it's filled in, that piece stays hidden.

## Add a project

Create `src/content/projects/<name>.md`, for example `src/content/projects/fan-app.md`:

```md
---
title: Fan app
org: Personal
status: building
desc: One sentence on what it is and your part in it.
url: https://example.com
order: 7
---
```

- `org` is the organisation. Atrium and Netcore already exist; any new name gets its own filter button.
- `status` is `live`, `building` or `internal`.
- `desc` is optional. Leave it out and only the title shows.
- `url` is optional. When it's set, the row gets a Visit button that opens the link in a new tab.
- `embedUrl` is optional. When it's set, the row gets a Try it button that opens the page inside the site.
- `order` sets the position in the list, lowest first.

## Write a post for the Real Madrid Room

Create `src/content/posts/<name>.mdx`. The file name becomes the address: `my-post.mdx` is published at `/room/my-post/`.

```mdx
---
title: The post title
category: Tactics
excerpt: One or two sentences that appear on the homepage card.
readMinutes: 5
draft: true
---

Write the post here, in plain paragraphs.

<PullQuote>A line you want to set large.</PullQuote>
```

While `draft` is `true`, the post shows on the homepage as "Coming soon" with no link. To publish it, set `draft: false` and add the date: `date: 2026-12-01`. A published post gets its own page, a share image and an entry in the RSS feed.

## Change contact links, the best XI or the channel

Edit `src/content/site.json`.

- `contact.email` is used by every Email me button.
- `contact.linkedin` and `contact.cv` add LinkedIn and CV buttons to the Contact section once they're filled in. For the CV, put the PDF at `public/cv.pdf` and set `cv` to `/cv.pdf`.
- `bestXI.formation` is the label on the pitch, like `4-3-3`. Each player has a position, an `x` and `y` (percent across and down the pitch) and a `name`. Once any name is filled in, the caption changes from "Picks coming soon." to the formation.
- `bestXI.title` is the heading above the pitch. `bestXI.coach`, `bestXI.assistant` and `bestXI.subs` (a list of names) show under the pitch once they're filled in.
- `channel.url` adds a Watch the channel button to the Real Madrid Masala card.
- `siteUrl` is the live address of the site. It's used for share links, the sitemap and the RSS feed.

## Add a game

1. Put the game's single HTML file at `public/games/<id>/index.html`, for example `public/games/quiz-night/index.html`.
2. Add an entry to `games` in `src/content/site.json`:
   ```json
   {
     "id": "quiz-night",
     "kind": "hosted",
     "title": "Quiz night",
     "src": "/games/quiz-night/",
     "meta": "Team quiz for 4 to 20"
   }
   ```
3. Add its poster at `src/components/games/quiz-night/Poster.astro`. Copy `src/components/games/ucl-draft/Poster.astro` and change the words and the artwork. A `Thumb.astro` next to it sets the small shelf picture; without one, the shelf shows the game's initials.

The game file only downloads when someone presses Play.

## Change the About or Work copy

Edit `src/content/profile.json`. Dates use `YYYY-MM`, like `2026-02`. An `end` of `null` shows as "to now".

## Sports tech lab (`src/content/lab.json`)

The lab sits at the bottom of the Real Madrid Room. Each idea has:

- `title`, `tags`, `status` (`Idea`, `Building` or `Demo`), `summary`, `how` and an optional list of `questions` shown as "What it would change".
- `video`: leave it `""` to show the "Demo video coming soon" box. To add a demo, put the file in `public/lab/` (for example `public/lab/rule-lab.mp4`, MP4 or WebM) and set `"video": "/lab/rule-lab.mp4"`.
- `link`: an optional `https://` link to a live demo or write-up, shown as "See the demo".

The first idea in the list gets the large card.
