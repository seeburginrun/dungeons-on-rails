# Make your own

**Shortest way in: add a ready-made adventure, change one thing, and save it under a new name.**

- [A story](#make-an-adventure)
- [Somebody else's map](#bring-in-a-map-or-a-story)
- [Your own pictures](#use-your-own-pictures)
- [A map on paper](#print-a-map)
- [The file format](#the-adventure-file)

## Make an adventure

1. Open **Map tools**, press **New map**, and draw it with **Paint**.
2. Add monsters from the **Monsters** tab, and traps, stairs and treasure from the **Things** tab. Drag them into place.
3. On the **Table** tab, press **Write the story**. Fill in the goal, what to read out and two rolls. Lessons explain what makes each part work.
4. Press **Adventures**, then **Save as an adventure**. It joins your list, or downloads as a file to share.

Your adventures are plain files in `data/adventures`. A map made from a picture cannot be saved as an adventure yet.

<img src="pictures/adventures.webp" alt="The list of ready-made adventures, each with its level, its number of maps and an Add button." width="720">

## Bring in a map or a story

1. Open **Map tools** > **Adventures** and press **Bring one in**.
2. Choose the file. Several files at once become a campaign, in the order of their names.
3. Untick anything you do not want, and add it.

| From | What to choose | Good to know |
| --- | --- | --- |
| [donjon](https://donjon.bin.sh/5e/dungeon/) | Its JSON download | Up to 120 by 120 squares. Its traps go off when a hero steps on them. The notes say what else each one does |
| [One Page Dungeon](https://watabou.github.io/dungeon.html) | Export as JSON | A small dungeon with a story |
| Dungeondraft and others | Universal VTT (`.dd2vtt`, `.uvtt`) | The picture, the walls and the doors. A window becomes a door. If the walls are wrong, clear **Walls** in **Map tools** |
| Words | Paste them, or a `.md` or `.txt` file | Each chapter becomes a plain room. DoR finds the monsters, rolls and gold, and hides them |
| DoR | A file somebody saved | |

If DoR does not have a monster, one of the same strength stands in, and your notes say which. Bring in only what you are allowed to use.

## Use your own pictures

1. On the GM screen, open **Settings** and press **Use our own pictures**.
2. Pick a kind of picture, and type a name to find one.
3. Press **Change** and choose a drawing or a photo. Every screen updates straight away.

**Put back** deletes yours and brings back the one that came with DoR. Your pictures stay in `data/uploads`, which git ignores. Everyone at the table can see them.

To change one hero only, open that hero's page and use **My picture**.

### Many pictures at once

Save them in these folders, then restart. Use PNG, JPEG or WebP. Square pictures about 512 pixels wide look best.

| Folder in `data/uploads` | Name each file after | Example |
| --- | --- | --- |
| `monsters` | The id in [monsters.json](../monsters.json) | `owlbear.png` |
| `heroes` | Class and species | `wizard-elf.jpg` |
| `pieces` | The same names as `monsters` and `heroes`, or world, `prop` or `decor`, and thing, as PNG with a see-through background | `wizard-elf.png`, `fantasy-prop-chest.png` |
| `items` | Words in the item's name | `key.jpg` is used for "2 silver keys" |
| `spells` | The spell | `fire-bolt.jpg` |
| `ground` | World and part: `floor`, `grass`, `dirt`, `water`, `lava`, `wall`, `bricks`, `door` or `tree` | `fantasy-floor.jpg` |
| `props` | World and thing, with a see-through background | `fantasy-chest-open.png` |
| `decor` | World and decoration, with a see-through background | `fantasy-flowers.png` |

For another world, put it first: `epic-owlbear.jpg`. A species from an extra book has one picture for every class, such as `toh-catfolk.jpg`.

### Paint a new set with an image generator

The prompt files make nine pictures at a time: [monsters](../portrait-prompts.md), [heroes](../hero-prompts.md), [items](../item-prompts.md), [spells](../spell-prompts.md), [ground](../map-prompts.md), [furniture](../prop-prompts.md), [decorations](../decor-prompts.md) and [other worlds](../world-prompts.md).

1. Save each finished sheet in `data/sheets` under the name in the prompt file, such as `sheet-01.png`.
2. On Windows, run `npm run portraits` to cut the sheets up. For one kind only, add its name: `npm run portraits -- piece`.
3. Restart DoR.

If you have Codex signed in with a ChatGPT account, `npm run art item-03` paints one sheet for you. Without a name it paints every missing sheet, at about a minute each, and uses your ChatGPT allowance.

### Your own music

Save a track in `data/uploads/music` with a mood as its name, such as `battle.mp3`, then restart. The moods are `calm`, `tavern`, `forest`, `cave`, `spooky`, `storm`, `magic`, `battle` and `victory`. MP3, M4A, OGG and WAV work, but Safari may not play OGG.

## Print a map

1. Pick the map, open **Map tools** and press **Print this map**.
2. Choose what comes out: the players' map in one-inch squares, a page of secrets for you, or paper figures.
3. Print at actual size, or 100%. **Fit to page** makes the squares too small.

The players' map never shows hidden monsters, traps or things. Tick **Only the part they have found** to leave out the rest.

**The whole story in one go.** Press **Print the whole story** in **Map tools**. You get a first page with the places in order, your secrets for every map, and an empty page to write down what happened. Tick the boxes to add the maps in big squares, a fight sheet for each map, an example of a round on paper, the paper figures and a page for each hero.

## The adventure file

An adventure is a JSON file. Copy one from [adventures](../adventures) and change it. The Rats of Barrel Inn uses most of the format.

Each `map` row is a line of letters:

| Letter | Ground | Letter | Ground |
| --- | --- | --- | --- |
| `f` | Floor | `#` | Wall |
| `g` | Grass | `D` | Door |
| `d` | Dirt | `t` | Tree |
| `w` | Water | `0` | Nothing |
| `l` | Lava | `p` | Deep water |
| `m` | Mud | `i` | Ice |
| `W` | Window | | |

Each scene can have:

| Field | What it holds |
| --- | --- |
| `goal`, `read`, `out` | What the players see, what you read when they arrive, and what you read when they leave |
| `start`, `exit` | The square they come in on, and the gold flag |
| `monsters` | Ids from [monsters.json](../monsters.json). For your own monster, give `name`, `ac` and `hp` |
| `props` | Things with treasure inside: `chest`, `barrel`, `table`, `campfire`, `bookshelf`, `bed`, `statue` or `cart` |
| `spots` | Surprises. `what` is `trap`, `message`, `stairs` or `pin`. For stairs, `to` is the number of the scene, counting from 0 |
| `letters` | Letters to hand to the players |
| `dark` | `true` for a dark map |
| `teaser` | In the last scene, a hint of the next story |
| `paper` | A short scene to play with the screens face down: `title`, `read`, `notes`, `rolls` and `end`. The Missing Moon Bell has one |
