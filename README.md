<img src="icons/192.png" width="96" alt="">

# No Ground Floor

An endless 3D city, seen in first person. No ground, no sky and no edge: it builds itself in every direction as you walk, climb and fall through it.

**Play:** https://thewensen.github.io/no-ground-floor/ (phone or computer)

![Six regions, each laid out in its own way](pictures/new-layouts.jpg)

- Every spot has a short address. Send it to someone and they stand right where you stood.
- Ten regions lie around the start. Beyond about 1 km, every region makes up its own look, layout, sounds, jobs and giant wonder.
- Residents have a name, a job and a tune. Look at one to become them, or tap a bird and fly.
- What a resident carries is what you can do as them (`game/jobs.js`): free hands climb any wall, a broom leaps, a basket or umbrella floats down, a bucket slides, books point to a wonder you have not seen, and a lantern lights the dark and shows hidden doors.
- About half the blocks have a house you can walk into: flats, workshops, libraries, gardens, tea rooms and stairwells, matched to their region and to whoever lives there. Look for a door with a small lamp above it. Some finds are only indoors, and back doors and balconies lead on.
- You carry half a song. Hum it to anyone, and a sign leads you to the person nearby who has the rest.
- Time passes and the weather changes, the same for everyone in the same place. A day lasts 16 minutes.
- Hum in the street with nobody in particular in mind, and the neighbours join in, one by one.
- A journal keeps what you find. It is saved in your browser only.

## Run it
There is no build step. Serve this folder with any static server, for example `python3 -m http.server`, and open it.

## How it works
Everything is worked out from whole-number block coordinates and one seed, so every device builds the same city. Changing the seed, the hash salts or their order in `game/city.js` moves every shared address.

| File in `game/` | What it does |
| --- | --- |
| `city.js` | The rules: blocks, streets, stairs, posts, regions, addresses, place names |
| `regions.js`, `biomes.js`, `giants.js` | The ten regions near the start, the generator for all others, and their wonders |
| `plans.js` | How each region is laid out: towers, halls, canyons, wells, hanging streets and more |
| `deep.js` | What changes on the way down: night, hanging houses, lifts back up, odder people |
| `shapes.js` | Which roofs slope and how, dormers, corner towers, bays and blank walls. Drawing and walking both ask here |
| `mesh.js`, `trim.js`, `worker.js` | Turns a block into triangles with baked light, in the background |
| `render.js`, `tune.js` | Drawing, and picture quality that follows the device |
| `body.js`, `main.js` | Movement, controls, menu, saving |
| `people.js`, `figures.js`, `crowd.js` | Who lives where, what they look like, how they react |
| `folk.js`, `looks.js` | Drawing the residents from real human shapes, and choosing how each one looks |
| `herd.js`, `wild.js` | Which animals live where, and what each does when you meet, ride or become it |
| `game/native.js`, `growths.js` | What a region does to whoever lives there: coats, clothes, what settles on them, and what grows on shells, antlers and collars |
| `gait.js`, `paws.js` | How people walk, turn, stand and gesture, and how cats, dogs and deer place their feet at a walk, trot or gallop |
| `zoo.js` | Drawing the animals: joints, fur, wet skin, shell and jelly |
| `hours.js`, `sky.js` | The clock and the weather of a place, and what they do to the light |
| `indoors.js` | Which house has a door that opens, how its rooms and stairs lie, what stands in them and what you bump into |
| `rooms.js`, `kit.js` | Draws a room: walls with real openings, furniture, and light baked in by a background worker |
| `street.js` | Neighbours at their windows, and the street that sings along |
| `song.js`, `sound.js` | The song search, and all sound (made in the browser, no recordings) |
| `finds.js`, `journal.js` | Small finds and the journal |

Region kinds from 10 up are numbered as they are met, so the numbers differ between devices. Ids and addresses use the region's key (`a,b,c`) instead.

## Tests
Rules, no browser needed: `node test/rules.test.js 500`, `walk.test.js 4`, `people.test.js 200`, `song.test.js 100`, `biomes.test.js 400`, `roofs.test.js` (landing on and walking over sloping roofs), `rooms.test.js 300` (walks into rooms, up the stairs and out of every other door), `float.test.js 30 3` (looks for parts that hang in the air with nothing holding them).

In a real page, with [Playwright](https://playwright.dev) installed: `node test/play.mjs phone|desk|wide`, and the same for `be.mjs`, `birds.mjs`, `far.mjs`, `songplay.mjs` and `discover.mjs`. Screenshots go to the folder in `SHOTS`.

`node test/jobs.mjs phone|desk|wide` becomes one resident of each kind and uses what they can do.

`node test/kin.mjs out.jpg 0-5` (or `m0-5` for made-up regions) photographs residents and animals standing in their own region.

`node test/living.mjs phone|desk|wide` checks the hours, the weather, the windows, night deer and the singing street. `node test/indoors.mjs outdir phone|wide` plays a visit indoors, and `test/homes.mjs` photographs any room. `node test/cost.mjs` compares frame times in each weather.

`node test/gait.test.js` checks that feet stay where they are put and nothing jerks; `node test/motion.mjs out walk` films someone moving (also `stop`, `turn`, `wave`, `quad:deer:9`).

`node test/wild.mjs phone|desk|wide` meets every kind of animal, does what you can do with it, and becomes each one.

`node test/deep.mjs phone|desk|wide` goes far down: landing on hanging houses, lifts, the finds that are only there. `node test/depths.mjs` photographs any level.

`node test/empty.mjs` checks that the city never goes missing: at every quality step, when a phone stops a background worker or takes the graphics away, on long falls and jumps far away, and that shapes stay small enough in memory.

## Credits
Residents are made from [MakeHuman](http://www.makehumancommunity.org) models, clothes, hair and skins (CC0), fitted and packed by the scripts in `tools/people/`. The animals are sculpted by `tools/zoo/build.py`. How residents walk comes from recordings of real people: the data used in this project was obtained from [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu); the database was created with funding from NSF EIA-0196217. `tools/walks/export.py` turns them into `game/walks.js`. Surface scans from [Poly Haven](https://polyhaven.com) (CC0). Drawn with [three.js](https://threejs.org) 0.180 (MIT). Typefaces: Dela Gothic One and Figtree.
