# Three Pins

A one-thumb golf game for phones. Play three holes, send a link, beat your friends.

Play it: https://fisher29norris.github.io/three-pins/

- `src/challenge` is the round, the link that carries it, and what the phone remembers. `src/flow.js` moves between screens. `src/view/ghosts.js` replays friends' shots.
- **Links already sent must keep working.** `tests/sent-links.json` holds real ones with the exact finish of every shot. If a change to `src/sim` breaks that test, keep the old physics beside the new and raise `RULES`. Holes and colors are stored by position, so only add to the end of those lists.
- `node tools/challenge.mjs [small]` plays a five-person challenge on five separate pretend phones, then tries damaged links, closed browsers and pass and play. `crowd.mjs` shows eight ghosts. `cover.mjs` redraws the link preview. `bag.mjs`, `fit.mjs` and `shimmer.mjs` check the clubs, the club card and the far trees.
- `src/sim` is the ball, clubs and course. It runs on a fixed clock with maths that every browser does identically, so a shot finishes in the same place on every phone.
- `src/sim/holes` has one file per hole. `src/view/themes.js` gives each its light, colors and trees, and `src/view/landmarks.js` the thing you remember it by. A round is any par 4, any par 3 and any par 5, drawn at random.
- `src/view` draws it. `src/ui` is the swing meter, sounds and styles.
- `npm run dev` to work on it, `npm test` to check it, `npm run deploy` to publish.
- `node tools/bots.mjs` plays the hole with imaginary golfers and checks the camera. `node tools/engine-check.mjs` compares the physics in a second JavaScript engine.

See [SOURCES.md](SOURCES.md) for licences.
- `node tools/tour.mjs <menus|drive|sand|wet|putt|approach> [WxH]`, `levels.mjs <low|medium|high>` and `finish.mjs` save pictures of each kind of moment. `sounds.mjs` checks the crowd sounds render. `update.mjs` checks that old pages replace themselves.
- `ballsize.mjs [holes]` follows the ball over whole holes and prints its size on screen, which must stay between about 5.9 and 8.4.
- `roundball.mjs [holes]` plays several holes in one visit and checks that the ball keeps its full shape on every one.
- Smoothness: `audit.mjs [folder] [holes]` lists every frame that does something a phone would trip over (`HOLE=n` for one hole). `weight.mjs` and `cost.mjs` show what each hole and each part costs to draw. `perf.mjs <slowdown>` measures loading. `webkit.mjs` plays a shot in the iPhone's browser engine.
- Holes: `map.mjs`, `looks.mjs`, `walk.mjs <holes>` picture a hole from above, in passing and shot by shot. `cards.mjs` redraws the pictures in the hole picker. `ace.mjs` finds a real hole-in-one and pictures the celebration, `results.mjs` the results picture.
