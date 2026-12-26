# sxsw-web

A phone-first web app for working through a SXSW lineup and deciding what to see: pick
music, films or speakers, narrow to a genre and a keyword, save that as a list, then go
through it one card at a time and rate each *must*, *maybe* or *skip*.

It runs at `sxsw.bjerre.io` for signed-in members of one group. The data and the ratings
are in [sxsw-mcp](https://github.com/bjerre-io/sxsw-mcp); this app only talks to its
JSON API.

## Shape
SvelteKit (Svelte 5) on Cloudflare Workers, set up with the `cf` CLI
(`cloudflare.config.ts`). `src/hooks.server.ts` keeps the signed-in session in an
encrypted cookie and renews it; pages load from the API with the person's token, and the
browser's own calls go through `src/routes/api`, same origin only. The service worker
keeps the app's shell and nothing else.

| Page | Shows |
| --- | --- |
| `/` | What one can do, as icons: explore music, films and speakers, the crew, the finds, showcases; the current list, to go on with, and the others |
| `/explore?` | Mode, year, one or several genres and their styles, and a keyword, with a live preview; start a list, or open the one there is of this choice |
| `/look/{id}?` | One act, film or speaker by itself, with the choice of `/explore` behind it: hear it, rate it, start a list from here. `from=`: named on another card |
| `/l/{list}` | The list: re-arrange, remove, filter by rating, rename or delete the list. What comes to fit its filter is in it by itself, at the end, marked *New* |
| `/l/{list}/{n}` | One at a time: videos, icons of the services the act is on, facts, rating. Swipe, buttons or keys: arrows, `1` `2` `3` must maybe skip, `s` then `1`-`5` stars, `n` note. With a crew: who else has rated it, and once you have, what |
| `/crew` | The people you rate together with: make a crew or join one, listen together with one of your lists, invite with a link or by mail address, leave |
| `/join#<token>` | A join link: who it is from, and joining. Opens signed out; no server sees the token until it is used |
| `/together` | What the crew rated: agreed, close, split, waiting; settle a split; *Our plan* |
| `/picks?mode=&year=&of=` | What you, or your crew, rated must or maybe, best first; filter by must or maybe, stars and genre |
| `/picks/{mode}/{id}?year=` | The card of one of them, and on to the next in that order |
| `/act/{id}?from=` | Listen deeper: all clips of an act one after the other, bio and press with a cited summary, its pages elsewhere as icons under the video (Spotify's opens the "This Is" playlist, where there is one), acts close to it |
| `/showcases?year=&of=` | Showcases by night, ranked by what you, or your crew, rated |
| `/showcases/{id}?from=` | Who plays it; *Hear the rest*, *Listen again* |
| `/showcases/{id}/{act}?from=` | The card of an act on it, and on to the others |
| `/tv?from=` | Pair a TV by its code, choose or forget one |
| `/follow` | *Listen together*: the card the leader is on, changing with it, silent; on a TV, a remote of it like the leader's |
| `/together/{mode}/{id}?year=` | The card of something the crew rated, and on to the others |

## Development
Node 24 and a checkout of [sxsw-mcp](https://github.com/bjerre-io/sxsw-mcp) next to this
one (or `SXSW_MCP=<path>`), with `go`, `initdb` and `postgres` (15 or later) in `PATH`.

```sh
npm ci
npm run check             # types
npm test                  # unit tests
npm run e2e               # end-to-end tests on a phone-sized screen
npm run e2e -- card.spec  # some of them
npm run e2e -- --serve    # only serve the app, to try things by hand
```

`npm run e2e` starts sxsw-mcp's dev server: the real API on a throwaway PostgreSQL with
made-up data, and a stand-in for sign-in where you pick who you are. It then builds the
app against it, next to `sxsw-live`. `CHROMIUM=<path>` names the browser if Playwright's own isn't installed.
CI runs the types, the unit tests and a build.

## Deploying
From a signed-in machine: `npm run deploy` (`cf deploy`). The Worker needs the secrets
`OIDC_CLIENT_SECRET` (of the client `sxsw-web`) and `SESSION_KEY` (32 random bytes,
base64); changing `SESSION_KEY` signs everybody out.

A second small Worker, `sxsw-live` (`live/`), tells a crew's phones at once when something
changed. It has no address and no secrets. The app's Worker is bound to it, so it goes first:
`npm run deploy:live`, then `npm run deploy`. When it is away, phones ask every few seconds
instead.
