# Three Pins

A one-thumb golf game for phones. Play a hole, send a link, beat your friends.

Play it: https://fisher29norris.github.io/three-pins/

- `src/sim` is the ball, clubs and course. It runs on a fixed clock with maths that every browser does identically, so a shot finishes in the same place on every phone.
- `src/view` draws it. `src/ui` is the swing meter, sounds and styles.
- `npm run dev` to work on it, `npm test` to check it, `npm run deploy` to publish.
- `node tools/bots.mjs` plays the hole with imaginary golfers and checks the camera. `node tools/engine-check.mjs` compares the physics in a second JavaScript engine.

See [SOURCES.md](SOURCES.md) for licences.
- `node tools/tour.mjs <menus|drive|sand|wet|putt|approach> [WxH]`, `levels.mjs <low|medium|high>` and `finish.mjs` save pictures of each kind of moment. `sounds.mjs` checks the crowd sounds render. `update.mjs` checks that old pages replace themselves.
