# sk8finity

A vibe-coded Gridfinity skatepark builder for fingerboards. Design a park, fly through it at board height and download printable STLs.

[Open the editor](https://www.sk8finity.com/) · [Download the source ZIP](https://github.com/b38tn1k/sk8finity/archive/refs/heads/main.zip)

[Zack Freedman](https://zackfreedman.com/) created [Gridfinity](https://www.youtube.com/watch?v=ra_9zU-mnl8). The app runs in the browser. The skies, fonts, textures and geometry kernel ship with the build.

## Run locally

Use Node 22.12+ or Node 24 and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. A WebGL 2 browser with hardware acceleration works best. No API keys, account, Vercel CLI or database are needed.

```sh
npm test
npm run build
npm run preview
```

The park editor builds to `dist/`. Vercel uses the Vite settings in `vercel.json`. Use an HTTP server to preview it so the worker and WASM module load correctly. Park editing and STL export run in the browser.

The production site counts page views through Vercel Web Analytics on sk8finity.com and www.sk8finity.com. The editor omits URL queries and fragments and sends no park files or print settings. Analytics stays off on localhost and other domains.

## sk8finity FM

[Get the album](https://github.com/b38tn1k/sk8finity/releases/tag/sk8finity-fm-vol-1-expanded) · [Royal Chant](https://royalchant.bandcamp.com/) · [drunk on a bike](https://doab.bandcamp.com/) · [B38TN1K](https://b38tn1k.bandcamp.com/)

Each visit starts paused with a freshly shuffled queue. On this device, every album track gets a turn opening the station before one repeats, with a separate rotation for each artist filter. Click the cover to browse the playlist, filter by artist, skip, seek or follow the current track to Bandcamp. Turn shuffle off for album order. The player remembers the volume and artist filter on this device.

In [Warehouse](src/warehouse.ts), click or tap a gig poster in Orbit or Fly to play a track from that album on sk8finity FM. Tap it again for a different track when available. Picking a band outside the current filter switches this session to All artists. The small sleeves ship with the editor in [one texture](src/assets/warehouse-covers.webp), so the posters display offline.

The release ZIP includes the MP3s, cover, liner notes and an offline M3U8 playlist. The separate streaming playlist uses Vercel Blob. The release tag stores the MP3s with Git LFS in `soundtrack/` so a normal checkout of `main` stays small. Music and original artwork belong to the respective artists.

### Adding a track to the live station

Drop a tagged MP3 in the public `rotation/` folder in the connected `sk8finity-radio` Blob store. Include title, artist and album tags. Use one of the three artist names above. Add a JPEG or PNG front cover (under 300 KB) and the track's Bandcamp URL in the ID3 `WOAS` field. Missing links fall back to the artist's page. The station refreshes on a new visit after the cache expires, usually within ten minutes.

The optional Vercel function `api/radio.mjs` reads only that folder and keeps storage credentials on the server. It checks the first 100 entries and reads up to 1 MiB of each MP3 for tags. The published album in `src/soundtrack.json` is available independently of bonus tracks, including in the local editor. Playback and cover art need an internet connection. The editor makes no audio request until you choose to play.

## Build a line

- **New** opens a live grid. Choose Small (19 × 8), Medium (24 × 12), Large (32 × 16), or a custom size from 4 to 32 cells per side. Drag the green corner or use the number fields. Small fits two quarter pipes and a central funbox with three clear cells on each side. Choose Empty grid, Rail run or Funbox run.
- Click the park name or grid dimensions to resize, rename or change the environment at any time. If a piece would be cut off, the preview marks it red and keeps the current layout intact.
- **Pyramid** has four banks, diagonal hips and a flat top. It starts at 4 × 4 cells with a 35 mm rise. Resize the square footprint and height in the inspector. **Funbox** keeps its two opposing ramps.
- **Presets** includes three parks with push-in stair rails. Try **Warehouse 08**, **Pier Pressure** or **One with everything**. **Area 51** packs a 98 mm deep double bowl into the lab on a 30 × 20 grid. Four Outer corners wrap around offset decks for an S-turn between the two pockets. **One with everything** uses all 15 piece types on a 22 × 15 board at Air Temple. Wrecking Yard includes Punji Sticks and Broken Pavement. Undo restores the previous park after creating, opening or loading a layout.
- **Save** (Ctrl/Cmd+S) downloads a `.sk8.json` file. **Open** (Ctrl/Cmd+O) restores a project, including the `park.sk8.json` inside a print kit. The editor also saves a working copy in this browser. Files stay on your device.
- Drag a piece from the shelf, or choose it and click an open spot. Drag a placed piece to move it. Red previews indicate collisions or overhang outside the grid. Adjust height in 7 mm steps. Use **Bowl corner** for an inside bend and **Outer corner** to swing around the outside of a raised deck. Match profile, length, height and coping to the straight quarter pipes on either side. The two low edges of an Outer corner meet the flat floor.
- Drag the background to orbit, right-drag to pan, scroll or pinch to zoom. The scene menu opens on Warehouse by default. Skate inside the Area 51 lab, head above the clouds at Air Temple or dodge a meteor in [Extinction Event](src/extinction.ts). Pick Schoolyard, Boardwalk, Red Rock or [Sloppy Puppy Slugs](#sloppy-puppy-slugs) for a different view. The same menu toggles pixel rendering and the 96 mm scale deck. The reference board hides if it cannot find three adjacent empty cells.
- Keys 1, 2 and 3 switch Orbit, Fly and Top. In Fly, drag to look, use WASD to travel, Q/E to descend or climb and Shift for speed. Orbit and Fly stay above the deck and surrounding ground. The free camera can still pass through ramps and props.
- Choose **Demo** or press **4** for a looping cinematic preview. The camera sweeps over the whole park and tracks individual obstacles, dipping to black between shots. Move the pointer to reveal the controls. Click the picture, press **Esc** or press **4** again to return to your previous view. The radio keeps its current playback state.
- F frames the park. R rotates. D starts a copy. Arrow keys nudge. Delete removes the selection. G toggles the grid. Escape cancels placement. Use Ctrl/Cmd+Z to undo and Shift+Ctrl/Cmd+Z to redo.

## Print

Select a piece and use **Export STL → Selected piece** for a single binary STL. Stairs with **Push-in handrail** enabled download as a ZIP with two STLs and assembly instructions.

**Full park** downloads a ZIP with one STL per unique shape, a CSV counting the required copies and giving grid positions and rotations, an editable park file and notes. Rotation is counterclockwise from the part's exported orientation, around its centre, with coordinates measured from the lower-left of the board to the lower-left of the rotated footprint.

Choose a printer or enter a custom width and depth in millimetres. The edge allowance applies on all four sides. Use a smaller rectangle if your nozzle mode, clips, purge area or brim restrict the bed. Settings are remembered locally.

**Fit test** downloads a 1×1 tile and a matching baseplate. Print them at 100% scale. Standard keeps the original 0.25 mm clearance per side at the straight wall of the foot. Try Snug (0.15 mm) for a wobbly tile or Loose (0.40 mm) if it sticks. Advanced print settings allow 0.15–0.45 mm in 0.05 mm steps. Reuse the same test socket. Only the feet change.

When the print list includes a new push-in handrail, **Fit test** adds one miniature staircase and a three-post rail. The ZIP includes both tests on one 3MF plate if they fit your bed. Disable any objects you’ve already printed, or use the individual STLs. A grind rail, plain stairs or a reused handrail won’t add the stair test. The samples stay separate from your kit inventory.

**Advanced print settings** let you cap panels at 1–10 cells per side, set margins and combine tiles separately for each layer. The planner compares several floor layouts, keeping the lowest panel count. It scores seam length and penalises joins that cross the first four cells of a ramp exit. Disable **Keep seams away from ramps** to compare by panel count and seam length alone.

**Update a previous build** compares your current park with the last kit exported in this browser, a kit ZIP or its `manifest.json`. Choose a kit you actually printed. A saved park JSON also works, assuming the current printer, fit and panel settings. Comparisons run locally. Moving, rotating or recolouring an obstacle keeps it reusable. If you need three rails and already have two, the update contains one rail marked `qty1`.

The updated ZIP contains just the extra STLs and optional new print beds. Grey parts on the full assembly map correspond to `reuse-list.csv`. The notes list spare pieces. A layout-only update needs no new STLs. Compare against the newest kit next time. Its manifest records the whole assembled park, excluding loose spares.

Use the numbers in the bed preview and `assembly.svg` with the CSV's `map_id`. Filenames include the total copies required. Optional 3MF files are an alternative to printing the STLs. Import each bed once, keeping the objects together in their arranged positions. The files allow 3 mm between parts and contain geometry only. Check printer settings, height limits and keep-out zones in your slicer.

Flat fill and open Gridfinity baseplate panels are optional. They are divided into rectangles for the selected usable bed area. Individual obstacles stay intact. Reduce any oversized part or use a larger printer. Colours, scene props, stickers and the reference deck are visual aids. **Print as exported, feet down, with supports off.** Baseplates sit flat with the wide socket openings up. Preview the layers in your slicer before printing.

For a **push-in handrail**, print the stairs feet down and the rail flat on its side as supplied. Remove any brim, align one post on the landing and one on each tread, then press evenly until the shoulders seat. On the four-step presets, the top four tabs insert 10 mm and the lowest inserts 6.6 mm. Short or shallow stairs adapt the depth to keep the pockets closed. The sockets have 0.4 mm extra depth and 0.2 mm clearance per side, with an extra 0.15 mm along the run on interior posts. Gridfinity fit settings only affect the feet.

On even-width stairs the rail sits 8 mm off centre to keep the lower socket over a solid foot. Paired numbers on the assembly map give the stair ID first and the handrail ID second. When upgrading an older two-post build, use its kit ZIP or manifest for comparison so the new stairs and rail are both included.

Quarter pipes, Bowl corners and Outer corners each have a **Profile** selector. **Flow** is the default, with a rounded crest for riding up and down. **Vert** uses the original steep quarter ellipse for grinds and stalls. Both start with coping off. Turning it on adds a 0.2 mm strip behind the edge.

STL filenames and 3MF objects include `-flow` or `-vert`. **Update a previous build** recognises earlier `-smooth` ramps as Flow and the original unmarked curve as Vert. Older park files keep their recorded curve and coping setting. Untagged ramps load as Vert. When changing a bowl, use the same profile along the connected run.

The grind rail prints in one piece. A continuous fin flares into the deck along its entire length and narrows below the rounded 8 mm crown for truck clearance. At the default 35 mm height the fin is 18 mm wide at the base and 5 mm at the neck. The feet flare into the deck above the socket. All these features are designed for support-free FDM printing.

Punji Sticks uses staggered, flat-ended studs. Broken Pavement has a jagged gap between two raised slabs. Both print as single tiles, with adjustable height from 7 to 28 mm. The warning stripes and road markings are preview graphics.

All dimensions are millimetres. The target interface follows the [Gridfinity community reference](https://gridfinity.xyz/specification/), using 42 mm pitch and a 0.5 mm gap between neighbouring decks. Each cell has a 4.75 mm foot with bevels and rounded corners. The common riding surface is 9 mm above the foot bottom. The included baseplate uses a skeleton socket without magnets or clips. Individual plates can be fixed to a flat backing to prevent drift.

**Print a small test first.** Try two 1×1 flat tiles on the intended plate, then a transition next to a flat. Check the seam with real wheels. The geometry has been mesh-tested, but printer tolerances, ride quality, stiffness and fit require physical trials. Keep model scale at 100% in your slicer.

## Source map

- `src/model.ts` defines layouts, ramp profiles, collision checks and project validation. `src/sections.ts` and `src/handrail.ts` supply the grind rail, coping and push-in stair rail geometry to both the preview and the STL generator.
- `src/park-dialog.tsx` and `src/park-setup.ts` provide the interactive board preview, sizing and starter layouts. `src/hazards.ts` shares the new obstacle geometry between Three.js and the print worker.
- `src/view.ts`, `meshes.ts` and `art.ts` render low-poly geometry and handle camera controls with Three.js. `navigation.ts` bounds the camera. `spots.ts`, `surround.ts` and `warehouse.ts` build the environments.
- `src/solid.ts` builds closed solids with Manifold WASM. `print-plan.ts` tiles the floor and groups identical parts. `build-plan.ts` compares parts and reads older kits. `print.worker.ts` runs `kit.ts` generation and ZIP compression off the UI thread.
- `tests/` checks binary STL geometry, profile continuity, placement, project round trips and print coverage.

The project uses React, Vite, Three.js, Manifold, fflate, Lucide and locally bundled open fonts. Seven worlds are drawn in code. Sloppy Puppy Slugs uses a pre-rendered panorama.

### Extinction Event

Choose **Scene → Extinction Event** and orbit low to see a T. rex and Triceratops facing off beneath an erupting volcano. Follow the river past the waterfalls to find Stegosaurus, Ankylosaurus, pterodactyls, Archaeopteryx and a pair of long-necked sauropods. [The scene code](src/extinction.ts) draws the 360° panorama locally with Canvas paths and seeded variations. The scenery and three-toed tracks stay out of print files.

### Sloppy Puppy Slugs

The dogs and castles started as a photograph of a field. We used [DeepDream](https://research.google/blog/inceptionism-going-deeper-into-neural-networks/) to amplify the shapes that [GoogLeNet](https://docs.pytorch.org/vision/stable/models/googlenet.html) recognises in the clouds and grass. Repeated passes brought out the dogs, slugs and turrets at different scales. The original 360° photo is [Cloud Layers by Greg Zaal](https://polyhaven.com/a/cloud_layers), released under [CC0](https://polyhaven.com/license).

The editor loads the [finished panorama](src/assets/sloppy-puppy-slugs.webp) only when you select the scene. The neural network runs offline during production of the artwork. No park data goes to an AI service.
