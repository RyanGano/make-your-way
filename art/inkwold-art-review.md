# Inkwold pictures vs. the story text

A check of every picture used by `stories/inkwold.txt` (25 scene pictures plus the cover) against
what the text says about each place. The pictures listed under "Must redraw" and "Should redraw"
were redrawn on 2026-11-10 in the new Inkwold engraving style (`styles.inkwold` in
`art/prompts.json`); see "Redraw results" below. The old pictures are in `art/rejects/before/`.
The prompts in the "Rewritten prompts" section are the first versions; `art/prompts.json` has
the ones finally used.

## Redraw results (2026-11-10)

All 20 are now black-ink engravings with crosshatching, and none is in colour. Ten were redrawn
once more and four of those a third time, with stronger prompts each time.

**Now match the text:** whisperwood (black crosshatched trunks, curled ferns, crow on the
shoulder), library-door (map carvings, compass star, no lettering), ferry (hooded ferryman,
lantern, travellers hugging their knees on the bank), lantern-hollow (diners' legs turn into
roots), memory-river (snowman, cake and dog drifting in ripple rings), crow (whole bird in frame
on a blank signpost), drawn-door (a door outlined in the air, a child drawing it, a path beyond),
inkwold-cover, map-shop, ink-stair, raft, journal, word-shop.

**Closer, but still missing the key detail:**
- crossroads: the right side now fades to blank paper, but the road doesn't end at a clean cut
  and there's no half tree. FLUX won't draw a world cut off with scissors.
- slide: a big curvy slide down a mountain with a crow, but no loop-the-loop and no lone door.
- glass-city: an engraved city with a pavilion, crowd and cable car, but the buildings are stone,
  not glass.
- new-road: blank paper around a newly drawn road, but no giant pen drawing it (two tries).
- cable-car: the man leans out of the window, but nobody clings to the outside of the car.
- above-clouds: has the domed building above the clouds, but it isn't fading at the edges.

**Still wrong:**
- shop-sign: three tries, and every one put "MAP SHOP" lettering on the shop and left the crow
  off the sign. The current one has a compass-rose sign board and half-cropped lettering.

Things that might fix the rest: try `--model sdxl` for the glass city, or draw the cut-off edge
and the loop in after generation (e.g. mask the right third of crossroads to white).

## Why so many miss

1. **The shared house style forbids the Inkwold look.** The `style` block in `art/prompts.json`
   says "pure white background ... no gray tones, no shading gradients, no large solid black
   areas". The Inkwold text keeps asking for exactly that: "tall black trunks crosshatched with
   shadow", hills "shaded with careful hatching", a crow "very black, with a shine to his feathers
   like wet ink". Under the house style, the model draws white trunks and a pale crow.
2. **The scene prompts leave out the story's defining details.** The Whisperwood prompt says
   "dark enchanted forest ... like an old engraving", but nothing about black, crosshatched trunks
   or leaves drawn one by one. The crossroads prompt asks for the blank edge, but not the cut-off
   road or the half tree. The ferry prompt never says the ferryman has no face.
3. **Nothing in the prompts says the world is a map.** The story's whole conceit is that every
   place is *drawn*: engraver's hatching, map-style shading, a white page at the edges. None of
   the scene prompts ask for that, so most pictures come out as generic coloring-book fantasy.

**Suggested fix before redrawing:** give Inkwold its own style block (`gen-art.cjs` uses one
shared `style` today; it would need a per-story or per-scene override). Something like:

> Antique copperplate engraving, like an illustration from an old book of fairy tales or the
> decoration on an 18th-century map. Dense crosshatching and parallel hatching for shadow,
> solid black where the text says black, fine stipple, every leaf and blade of grass drawn
> separately. Black ink on white paper only. No text, letters or numbers.

## Must redraw: the picture contradicts or misses the text's main point

| Picture | Used by | What the text says | What the picture shows |
|---|---|---|---|
| `whisperwood` | wood | Engraving from a fairy-tale book; **tall black trunks crosshatched with shadow**; leaves drawn one by one; ferns curling like question marks; a narrow pale path | White trunks with blobby knots, no hatching, sparse leaves, straight spiky ferns, and an unexplained tower at the end of the path. The crow is on a tree, not your shoulder |
| `crossroads` | crossroads | Four roads under an **old stone signpost**; Ammer Mountain behind; **the road east cut off clean at a white edge, half a tree standing at it** | A wooden signpost, one road, a mountain with no Library, and **no Blank at all**, which is the point of the scene |
| `glass-city` | city, ending-vellum | A city **built entirely of glass** in fine silver lines; rainbows on the streets; a crowded square with refugees; a glass pavilion with a cable running up into the clouds | An ordinary stone-and-timber town with onion domes and a clock tower. Nothing is glass, and there's no cable car |
| `ferry` | river, ferryman, ending-ferryman | A tall thin figure in a long grey hooded coat; **under the hood, no face, just a smooth pale surface like the inside of a shell**; a flat-bottomed ferry at a jetty, lantern on a pole | **A man with an ordinary human face**, standing in a pointed rowing boat and holding a staff with a lantern. No jetty |
| `library-door` | gate, ending-tallow-library | Two great slabs of dark wood **carved all over with maps**: coastlines, ranges, rivers, cities; **brass handles shaped like compass roses**; a drop of ink on the threshold | Plain plank doors with round knobs. No carving |
| `slide` | flee | A long, wobbly, **hand-drawn slide** down the mountain through cloud, with an accidental loop; you, Orrin and Quill on it; a lone door at the crossroads below | A mountain with a white path and two crows. **There's no slide and nobody is on it** |
| `new-road` | ending-blank, ending-margin | A road being drawn **out into blank white** from the Library steps; grass, trees, a hill and a stream appear around it as it's drawn | A finished country road with a pipe or log down its middle and pencils scattered on it. No white page, no pen, nothing appearing |
| `lantern-hollow` | lights, redraw-hollow, feast, ending-feast | A round dell ringed by trees; a long **feast** table (white cloth, silver candlesticks, roast chicken, pie, berries, iced cake); drawn people too perfect, **legs fading into roots**; travellers **grown over with bark** around the edge; golden lights floating | Four people at a small round picnic table with one pie, two paper lanterns hanging from branches. No roots and no bark-covered figures, the two images that make the scene frightening |
| `memory-river` | pay, ending-river | Dark, smooth water with memories **flickering under the surface like fish**: a snowman, a birthday cake, a dog barking at the sea, a hand holding yours | The cake sits on the water and the snowman and dog stand on the bank. The snowman has a **coloured nose and cheeks** (the style is black-only), and a stray marker pen floats in the foreground |
| `cable-car` | stowaway, car, ending-wings | A **glass** car on a cable over the city of Vellum, climbing into the cloud around Ammer Mountain; **you clinging to a ledge outside the car**, Quill at your collar | A metal box with a child inside, two songbirds on the wire and a large leafy tree. Nobody is outside the car and there's no city below |
| `crow` | follow, ending-crow | A **very large, very black** crow, feathers shining like wet ink, on a signpost with blank arms, beside a road up a green hillside | **The crow's head is cut off by the top of the frame.** The feathers are mostly white with outlines, and there's no road or hillside |
| `shop-sign` | ending-home, ending-shop | The shop front with the bell over the door; in "Quill comes home", **Quill lives on the shop's sign** | A good shop front and bell, but **no crow**. The window-box flowers are **tinted red-brown** |
| `inkwold-cover` | cover | A land that looks like a map laid on a table; the Library, a great domed building, on the mountain | The building on the peak is a small chapel **with a cross on top**. The land looks like alpine scenery, not a map |

## Should redraw: right idea, wrong defining details

| Picture | Used by | Gap |
|---|---|---|
| `map-shop` | shop, wait, ending-tallow | The text has a long oak counter, cabinets of thin drawers, a great globe in a brass cradle, a big window and **a map pinned flat at its corners on the drawing table** with an ink road crawling across it. The picture is a cramped workshop with the globe *on* the table, a curled blank sheet, a hanging sheet on the wall, vases of plants and no window. The ending-tallow caption, "Drawing by lamplight", has no lamp |
| `drawn-door` | escape-hollow | The text has a **wobbly outline door drawn in the air**, glowing black against the green, with DOOR written across the top. The picture is a solid plank door between two log posts. No person, no pen. (The "DOOR" lettering can't be drawn under the no-text rule, but the wobbly ink outline can) |
| `above-clouds` | stair-top | The sea of cloud with island peaks matches. But the Library is drawn as a tiny garden gazebo. The text has a **great round building of pale stone** with ivy, worn steps, birds in the gutters, **edges going pale, a see-through pillar and a hole in the dome** |
| `ink-stair` | stair | The text has steps **zigzagging in switchbacks** up a cliff face with a drop on one side; a dry-stone hut with a **turf roof** and crooked chimney; a goat tethered outside; an old man whittling in the doorway. The picture has one straight flight, a thatched roof, a goat standing on the clouds far from the hut, and no hermit |
| `raft` | raft, raft-shore | The text has an old raft of **logs lashed with rope**, slimy with weed, poled from the boathouse; Quill on the highest log. The picture shows two logs that read as a dugout canoe, and the pole has a disc on the end |
| `journal` | journal, night | The text has a **fat, messy** journal stuffed with loose pages: notes written sideways and over each other, sketches, blots, a pressed flower. The picture is a tidy book with two framed pictures and no flower. The night caption, "A lamp left burning", has no lamp |
| `word-shop` | scrivener, ending-scrivener | The text has a **narrow glass room**, tiny shelves of word slips (some glowing), and **one word caged in wire, rattling**. Bess's thick glasses make her eyes "two blue moons". The picture is a wooden room with no glow and no cage. Bess herself is close |

## Fine as they are (small nits only)

- `tinker`: very close to Mabbet (round, cheerful, patchwork coat, cart of kettles). There are
  stray letters "TOL" on a tree trunk on the right.
- `hermit`: good. The roof is slate rather than turf, and there's a scribble on the map that reads like text.
- `library-dome`: the round library, shelves, ladders, spiral stairs and old man at a lamp-lit desk
  all match. It lacks the **hole in the dome** and the white creeping in, which "beneath the
  failing dome" calls for, and the desk is small and square rather than great and round. Fine for
  the endings that reuse it, after the Library is restored.
- `two-pens`: an old hand and a young hand drawing together. The modern pens aren't dip pens.
- `silver-pen`: works. Odd rope or tentacle shapes wind around the shelves.
- `the-blank`: a good picture of the road cut off at the white with a small figure looking in. It
  could use the half tree. It also stands in for the Library floor (blank) and the lamp post
  (ending-edge); see below.

## Captions that ask for a picture that doesn't exist

These scenes reuse a picture whose caption promises something different:

- `night` uses `journal` with the caption "A lamp left burning". There's no lamp or shop at night.
- `ending-tallow-library` uses `library-door` with the caption "The Library, on a door". The text
  describes a tea-tray-sized wooden panel with a library drawn on it in wobbly lines.
- `ending-edge` uses `the-blank` with the caption "A light at the edge". The text describes a lit
  iron lamp post with a circle of cobbles, grass and a bench inside the white.

Each could have its own picture, or keep its current one with a caption that fits.

## Rewritten prompts

Each one leads with what the text treats as defining. They assume the Inkwold style block above.

- **whisperwood**: A forest drawn like an engraving in an old book of fairy tales. Tall straight
  tree trunks inked deep black and densely crosshatched with shadow, crowding close on both sides.
  Above, a canopy of small leaves each drawn separately with tiny strokes. At the roots, ferns with
  fronds curled into tight spirals like question marks. A narrow pale path runs straight into the
  wood. A traveller walks on it, seen from behind, with a large black crow on their shoulder.
- **crossroads**: A valley floor where four dirt roads meet at an old carved stone signpost with
  two arms. Behind it rises a huge mountain drawn in long confident strokes, its peak lost in
  cloud. On the right-hand side, the road running east between low hills stops dead at a clean,
  straight vertical edge, cut as if by scissors, and beyond the edge is nothing but empty white
  paper. Half a tree stands at the edge, with branches on one side and nothing on the other.
  Fence posts lead up to the edge.
- **glass-city**: A city made entirely of glass, drawn only in fine thin outlines with no fill, so
  the far towers show through the near ones. Slender glass towers and bridges, glass bells hanging
  in the towers, a glass fountain. A crowded square full of refugees with bundles, handcarts and
  children. In the middle, a glass pavilion with a long cable rising from its roof up into the
  clouds, and a small glass cable car hanging from it.
- **ferry**: A tall, thin figure in a long hooded coat stands at the stern of a flat-bottomed
  wooden ferry tied to a jetty, holding a long pole. **Under the hood there is no face: only a
  smooth blank oval like the inside of a seashell.** A lantern hangs from a separate pole at the
  bow. The river is wide, dark and perfectly smooth. Along the grassy bank, travellers sit apart
  from each other with their chins on their knees, staring into the water.
- **library-door**: Two enormous dark wooden doors at the top of worn stone steps, **every inch
  carved with maps**: coastlines, mountain ranges, winding rivers, roads, tiny cities and islands.
  In the middle of each door, a brass handle shaped like a compass rose. The doors stand open a
  crack. Ivy on the pale stone around them.
- **slide**: A long, wobbly, obviously hand-drawn slide running all the way down the side of a
  great mountain, from the summit through a band of cloud into a green valley, with one
  accidental loop-the-loop partway down. A young person and an old man in a long coat hurtle down
  it hand in hand, with a crow tumbling through the air beside them. At the bottom, by a stone
  signpost, a plain wooden door stands upright in the road with no wall around it.
- **new-road**: A huge blank white page fills most of the picture. From the bottom edge, at the
  foot of some stone library steps, a single road is being drawn out into the white by a giant
  dip-pen nib, still wet at its tip. Where the road has been drawn, grass, a young tree, a small
  hill and a stream are filling in on either side. Further out, the white is still empty.
- **lantern-hollow**: A round dell ringed by tall engraved trees. In the middle, a long feast table
  with a white cloth and silver candlesticks, laden with roast chicken, bread, a pie and an iced
  cake. Perfect, smiling people sit around it. **Under the table their legs turn into long pale
  twisting roots running down into the earth.** Among the trees at the edge stand still human
  figures grown over with bark, with leaves sprouting from their hair. Small round glowing lights
  float in the air at head height.
- **memory-river**: Looking down into a wide, dark, perfectly smooth river. **Beneath the
  surface**, small pictures drift like fish, each in a soft rounded frame of ripples: a snowman, a
  birthday cake with candles, a dog barking at waves, two hands holding. The edge of a flat wooden
  ferry and a lantern pole are at the top of the frame.
- **cable-car**: A small cable car made of glass panes hangs from a single cable, climbing steeply
  toward a cloud-wrapped mountain peak. **A person clings to a narrow ledge on the outside of the
  car**, pressed flat against the glass, with a crow gripping their collar. Through the window, a
  man holding a birdcage reaches out to them. Far below, a city of glass towers and a valley of
  fields and rivers.
- **crow**: A very large crow, its feathers inked solid glossy black with fine white highlight
  lines like wet ink, perched on top of a wooden signpost with two blank arms. The whole bird fits
  in the frame with space above its head. Behind it, a packed-earth road climbs a long grassy
  hillside, the grass drawn in fine engraver's lines.
- **shop-sign**: The front of an old map shop on a cobbled street: a wooden door with a round
  window, a small brass bell above the door, two bow windows with rolled maps inside. **A large
  black crow sits on top of the hanging shop sign**, looking down at the street. Black ink only.
- **inkwold-cover**: A landscape that looks exactly like an antique map stood up and walked into:
  hills shaded with careful hatching, fields with dotted hedges, a winding river with engraved
  ripples, a dark ink-black forest, a glittering glass city in the distance. Rising behind
  everything, a mountain with a **great round domed library** on its peak. The far edges of the
  land fade into blank white paper. In the foreground, a large black crow on a signpost looks along
  a winding road.
- **map-shop**: Inside an old map shop: a long oak counter, cabinets of thin flat drawers, a
  large globe in a brass cradle on the floor, and a big window at the back. Under the window, a
  drawing table with a large map pinned flat at its four corners: hills, a forest, a river, a
  mountain with a domed building, and a single wet ink road crawling up from the bottom edge. The
  edges of the map are blank white. Spectacles folded on the counter.
- **drawn-door**: In a dim forest hollow, a tall door drawn in the air in wobbly, shaky ink lines,
  as if by an unsteady hand: an uneven rectangle, a lopsided handle and hinges, floating with no
  wall around it. A person holds a pen up to it, still drawing. The door is swinging open onto a
  pale path between tall black trees.
- **above-clouds**: The flat summit of a mountain above a sea of white cloud, other peaks rising
  from it like islands. In the middle stands a great round building of pale stone with a dome,
  like an observatory, with ivy up its walls and worn steps. **Its edges are fading to blank
  white, one pillar by the door is see-through, and part of the dome is missing, showing sky.**
- **ink-stair**: A narrow stone stair zigzagging back and forth in tight switchbacks up a sheer
  cliff face, with a long drop on one side. Halfway up, on a ledge: a hut of stones fitted without
  mortar, a turf roof, a crooked smoking chimney, a goat tethered by the door, and an old man
  with a long white beard whittling a stick in the doorway. The valley lies far below.
- **raft**: An old raft of round logs lashed side by side with rope, strands of weed hanging from
  it, drifting on a wide, dark, smooth river. A young person stands on it with a long plain wooden
  pole. A crow sits on the highest log. A tumbledown boathouse and reeds on the bank behind.
- **journal**: A fat, battered leather journal lying open on a desk, stuffed with loose pages and
  scraps sticking out at every angle. The open pages are a mess of sketches drawn over each other
  and sideways: a mountain, a winding river, a compass rose, a domed building. Ink blots, a
  pressed flower and scribbled lines (no letters). A green-shaded lamp burns beside it.
- **word-shop**: A narrow shop whose walls are made of glass panes, lined floor to ceiling with
  tiny shelves, each holding a single slip of paper. Some slips give off small rays of light. On a
  high shelf, one slip is shut inside a little wire cage, shaking. Behind the counter, a tiny,
  very old woman whose round spectacles are so thick her eyes look huge, holding up one slip.
