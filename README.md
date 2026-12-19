# Vinterlys

Vinterlys is a first-person winter scene inspired by the mountain landscape around Norway’s Sognefjord. The terrain, building, furniture, vegetation, sky, snow and soundscape are generated from geometry, textures and synthesis. The fjord is an artistic interpretation.

## Opening the standalone edition

Open Vinterlys.html in a current desktop browser with WebGL 2 and hardware acceleration enabled. A discrete GPU is recommended. The release includes the maps and runtime so it needs no connection after download. If a browser blocks local HTML, serve the containing directory over HTTP. Turn on sound with M or click to begin exploring. Browsers require a user gesture to play audio.
 
The supplied Morning Mist soundtrack loops in the background and shares the M mute control with the environmental sounds.

## Walking through the scene

Walk diagonally right to the illuminated steps. Cross the deck toward the middle glass panel. It opens automatically. The staircase on the left leads up to the loft. Walk past the end of the stairs on the left to reach the dining table and kitchen. Walk to the right of the fireplace and through the open timber door for the bedroom. The en-suite is through the timber pocket door beside the bedroom wardrobe. Approach from either side to slide it open. Both the terrace bowl and the living-room hearth can be lit and extinguished from nearby.

Both downstairs lighting circuits start on. Face the ivory rocker beside the large living room painting or on the kitchen window post next to the counter. Press E or tap the prompt. The living room circuit includes the mantel candles and Christmas tree. The fireplace, loft and bedroom remain independent.

| Input | Action |
| --- | --- |
| WASD and Shift | Walk and move faster |
| Mouse or arrow keys | Look around |
| Esc | Release the pointer |
| E | Use the nearby interaction, including wall switches and fires |
| H | Open controls and viewpoints |
| 1 to 7 | Go to the trail, terrace, hearth, loft, fjord lookout, kitchen or bedroom |
| R | Drink wine or rotate a carried floor object |
| Home | Return to the opening view |
| F, M, V | Full screen, sound and control visibility |

On touchscreens, drag on the left to walk and on the right to look. Tap the question mark to select a viewpoint.

## Building

Use Node.js 22 or newer. In this directory, run the following commands.

```sh
npm ci
node build.cjs release
```

The result is dist/Vinterlys.html. To make a development build with external texture files and inspection hooks, run the following commands.

```sh
node build.cjs
python3 -m http.server 3741 --bind 127.0.0.1
```

Open http://127.0.0.1:3741/ in a browser. While that server is running, node walkthrough.cjs exercises the route, viewpoint positions, snow tracks and fireplace interaction. The optional headless checks use Playwright Core and Chromium installed at /usr/bin/chromium. The capture script accepts a viewport width and a base filename, for example node test.cjs 1280 preview. The tests use software WebGL and can take time.

## Editing

- main.js sets up the scene, shadow camera, sky, atmospheric integration, HDR buffers, glow passes and adaptive resolution.
- shaders.js contains cloud density, solar transmittance, sky scattering, camera-ray integration through the fog, mountain and water shading and color grading.
- geo.js contains mesh batching, the cabin coordinate system, collision bounds and the material shaders.
- gallery.js mounts the supplied Bauhaus and MoMA posters along the bedroom passage and the landscape opposite the bedroom windows. The original PNGs are bundled at full resolution.
- bathroom.js builds the en-suite. bath-view.js animates the pocket door, limits rendering to visible rooms and projects a planar reflection through the mirror corners. The mirror excludes the landscape and captures the cabin beyond the door only while open. The shower, taps and tub are decorative.
- bedroom.js builds the rear bedroom and its curved textile surfaces. The framed musical cat poster above the bed uses musical-cat-painting.jpg.
  [View the rendered window desk](office-view.jpg)
- office.js builds the walnut desk and mesh chair in the bedroom window corner. workstation.js adds the woven panels, keyboard legends, steam and a one-time reflection capture for the display. desktop.jpg uses a rendered view of the fjord. Press 7 and turn toward the corner beyond the bed.
- lodge.js builds the cabin and furnishings. decor.js builds ceramics, table settings, printed matter, upholstery and small objects. finishes.js shades their materials. land.js and spruce.js build nearby terrain, drifts, tracks and instanced vegetation. distant.js scatters trees around the fjord.
- effects.js renders flames, smoke, sparks, powder and snowfall. sound.js synthesizes ambient wind, birds, footsteps and positional fires.
- explore.js handles walking, stairs, the automatic door and interactive controls.

The supplied maps are ready to build. The ridge atlas in fjell.jpg allocates more pixels to the northern peaks. The channels store diffuse skylight, the response to sunlight and snow coverage weighted by slope. The direct term still responds to changing cloud cover at runtime. The packed powder.jpg texture stores two slopes and grain intensity. To regenerate it, run bash snow.sh. To regenerate the mountain terrain on Linux with GCC and OpenMP, run bash terrain.sh. The optional noise sources can be rebuilt with the following commands.

```sh
g++ -O3 -ffast-math noise.cpp -o noise
./noise
gzip -kf n3.raw
node -e "require('sharp')(require('fs').readFileSync('n2.raw'),{raw:{width:1024,height:1024,channels:3}}).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('surf.jpg')"
```

## Cabin light and surface detail

The release includes all prepared assets. The extra tools in this section are optional for anyone changing the model.

The fixed opaque geometry casts shadows in an offline ray visibility pass. The offline pass integrates the area emitters across each receiver footprint after final mesh transforms. pack-light.cjs reconstructs linear light and circuit energies within each chart and replicates its gutters. The three lossless channels in room.webp store square-root encoded lamp response, fire response and local ambient visibility on flat surfaces. lamps.gz stores the corresponding values for vertices on curved objects and small details. circuits.gz records each lamp circuit’s fraction of that response, with four bits each for the living room and kitchen. Panel weights occupy the unused lightmap alpha channel and mesh weights use one byte per vertex. The shader decodes panel weights before interpolation to preserve light spill. lightmap.js builds the same secondary UVs at runtime. The shader modulates firelight with the two live fire controls. The sunlight shadow map and cloud transmittance stay dynamic. Room reflections combine an environment lookup, approximated window visibility and highlights from local lights.

After changing cabin geometry, emitters or object order, regenerate all three lighting files together. Run the following on Linux with GCC, OpenMP, gzip and the Embree 4 runtime installed as libembree4.so.4. Use bash bake.sh without the argument for a quick test. The offline copy of the scene in dump.js uses the same procedural seed as the browser. Changes to random number consumption before cabin construction must be mirrored in dummy.js.

```sh
bash bake.sh full
node lightmap-test.cjs
node shadow-cache-test.cjs
node build.cjs release
```

The five processed material maps contain tangent-space detail in red and green. Blue combines local albedo variation and roughness information. The following CC0 textures are from [Poly Haven](https://polyhaven.com/license).

| Asset | Artist | Packed file |
| --- | --- | --- |
| [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) | Jenelle van Heerden | joinery.jpg |
| [Rock Face 03](https://polyhaven.com/a/rock_face_03) | Dario Barresi and Rico Cilliers | schist.jpg |
| [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) | colormass and Rico Cilliers | twill.jpg |
| [Brown Leather](https://polyhaven.com/a/brown_leather) | Rob Tuytel | hide.jpg |
| [Wool Boucle](https://polyhaven.com/a/wool_boucle) | colormass and Rico Cilliers | check.jpg |

To retrieve the 1K source maps and repack them, use the commands below. Only the fetch step needs a connection and curl. The last command regenerates the illustrated book covers, titles and framed prints using SVG and local DejaVu fonts.

```sh
node fetch.cjs oak_veneer_01 rock_face_03 poly_wool_herringbone brown_leather wool_boucle
node textiles.cjs
node print.cjs
```

For the same close-up cameras used during development, start the development server and run the following command in another terminal.

```sh
node shots.cjs 1440 view posters landscape bedroom panorama reverse den table front loft library
```

## Rendering and limits

The scene uses Three.js and custom WebGL 2 shaders. The direct-light model integrates moving cloud density into a transmittance map and samples it along view rays up to the visible surface. Snow bounce and indoor fill use approximate lighting. Screen-space occlusion supplements baked contact shadows, distant terrain uses baked visibility, and water and glass use an environment probe. The runtime uses rasterization. Books, table settings, appliances and candles are decorative. Snow compression is tracked in a moving surface map with a finite history. The walkable area follows the cabin and terrace with roughly six metres of surrounding snow and a narrow approach to the opening viewpoint. The distant water and peaks are scenery.

Frame rate depends on GPU, browser, resolution and view. The renderer adapts its internal resolution and integration step count. The development checks validate functionality and composition on software WebGL. They do not measure performance on a gaming GPU.

Three.js is distributed under the MIT license included in THREE-LICENSE.txt.

## Matched rendering test

Run node measure.cjs from this directory after building the development version and starting the server on port 3741. The included files in benchmarks contain the raw per-frame times in milliseconds from Chromium with SwiftShader on the two-CPU test host. The original.json file records the previous edition. Lower times indicate faster rendering. Only the current edition has a bedroom. The original measurements are from the furnished cabin build before the bedroom addition.

| View | Previous mean ms | Revised mean ms | Previous triangles | Revised triangles |
| --- | ---: | ---: | ---: | ---: |
| Trail | 1562 | 1573 | 1,449,187 | 1,476,411 |
| Fjord lookout | 1058 | 986 | 1,133,772 | 1,114,419 |
| Lounge | 1843 | 1931 | 1,302,818 | 1,330,042 |
| Bedroom | — | 1820 | — | 1,724,484 |

Each view has one unmeasured warm-up frame followed by six measured frames at 512 × 288, with a small rotation per frame, a fixed resolution and one weather update per six frames. The test synchronizes by reading back one pixel. Triangle counts and draw calls refer to the final frame of each view. The two versions used identical camera movement, viewport and test settings. This short rendering comparison excludes startup, walking physics and audio. Software rendering was too slow for interactive play. Use a hardware-accelerated browser for exploration.

## En-suite checks
[View the en-suite from the entrance](bathroom-view.jpg)

Run `node bathroom-test.cjs http://127.0.0.1:3741` after starting the development server. It follows a walking route from the bedroom into the shower and back, checks fixture collisions and the cat route, and counts reflection captures for visible, stationary and hidden views.

## Cabin companion

The tabby starts near the lounge rug. It wanders while the player is outside or resting, and approaches when the player moves indoors. The companion uses the furniture collision boxes on both floors, with a sloped connector for the stairs. The source walk and idle clips blend according to travel speed. Paw shadows follow the four animated toes in world space on floors, rugs and individual steps. The body shadow follows the hips and spine. Stairs use body pitch and height adjustment, so individual paws can intersect the treads.

The supplied 500,000-triangle GLB was reduced to 54,000 triangles with meshoptimizer. The compressed companion.glb.gz includes the original skeleton, resampled animations, 2048 px color, 1536 px normal and 1024 px metallic-roughness maps. Three.js loads it asynchronously using its bundled Meshopt decoder (see MESHOPT-LICENSE.txt). The separate hosted asset uses a .bin suffix to avoid automatic HTTP decompression.

Run node companion-test.cjs with the development server running on port 3741 to test approaches to five locations. Pass a different server origin as the first argument if needed. Earlier benchmark tables predate the companion.
