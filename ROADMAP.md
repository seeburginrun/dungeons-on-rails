# Roadmap

The goal: players and Dungeon Master learn D&D on rails, then play it with paper and dice and no tablets. New features should help people need DoR less.

Sections 1 to 4 are built. Each one lists what is left to do.

## 1. Play levels, from age 8 to adult (built)

- Levels: 8+, 11+, 14+ and Adult. Set for each hero, so brothers and sisters can differ.
- A level changes what the screen shows and explains, not what is stored. The full sheet always exists, so the level can change mid-campaign with nothing lost.
- Monsters and items are the full adult versions at every level. Only the wording and the number of choices change.
- The Dungeon Master sees how hard a fight is for this party before starting it.

## 2. Campaign builder (built)

- A campaign is a list of scenes. Each scene holds a map, placed monsters, ready-to-send rolls with their outcomes, treasure, pictures or letters for the players, and notes.
- Built, ready-made and imported campaigns use one file format, so any of them can be edited, copied and backed up.
- Several campaigns can exist side by side, each with its own heroes and progress.
- Still to come: picture maps, and pictures inside letters, when saving an adventure file. Walls and doors from Universal VTT maps.
- The format records which world it belongs to from the start (see 3).

## 3. Other worlds (built)

- A world pack swaps the peoples, classes, skills, gear, monsters, map terrain, words and colours. The d20 rules underneath stay the same.
- In DoR now: Fantasy and Epic Quest. Space and Neon City came out on 28 December 2026, because the main game has more to build first. Everything they had is in git, under the tag `space-and-neon-city`.
- Packs shipped with the app use original names. Star Trek, Lord of the Rings and similar names stay in the family's own packs, outside this repository.
- A world renames things and changes the colours. Every rule, number and rule description comes from the fantasy data.
- Still to come: loading a family's own world from a file, and rule descriptions in each world's words.

## 4. Practice mode for the Dungeon Master (built)

- Automated players fill the table so the Dungeon Master can rehearse alone.
- Practice runs on a copy of the campaign. Real heroes, maps and progress are never touched.
- Automated players answer roll requests, move, attack, heal and end their turn through the same actions as a tablet, so the Dungeon Master screen behaves as it would on the night.
- Each has a style: careful, reckless, helpful, or easily distracted (wanders off, pokes things, asks to pet the monster).
- Players react to what you say. Without AI they pick up on words they know. With Ollama, a free AI on your own computer does the talking. Both are built.
- Fast-forwarding a fight many times also feeds the "how hard is this fight?" gauge in section 1.

## Version 1

Version 1 is ready when a family that has never played can start a story, finish it, and want another. This list comes from [twelve test games](PLAYTESTS.md) with invented new players.

### Must fix: these stop a story (built)

The first test games found seven problems that stopped a story: shut doors in a fight, ideas in front of the story, lost fights, heroes who stay down, chests and tables that did not open, a roll box that stayed, and "What next?" out of sight on a tablet. All seven are built. The same twelve tables played again, and every one finished a story.

### Should fix: these make it slow or confusing (built)

Twenty-two smaller problems came from the same games and from two [blind tests](PLAYTESTS.md). All are built: something to do while waiting, stories fitted to the number of players, shorter pages, plain words for new adults, moves that hide when they cannot be used, and a clearer last page.

### Easier for children (built)

- A speaker button reads questions, letters and moves out loud.
- Up to three picture buttons on a turn, with the rest folded away.
- A plan and something to spot while others play.
- An answer to every press on the map.
- A second chance before hurting a friend or ending a turn too soon.

### Before anyone else gets it

1. Play two evenings with real people, one of them on paper. Watch, and write down where they stop.
2. Try it on a real iPad and iPhone, listen to the speaker buttons, and print a map, a hero and the paper pieces.
3. Choose a licence for DoR's own code and pictures, and add screenshots to the README.

### After version 1

- Several tables on one server, each with its own Dungeon Master, PIN and players. DoR runs one game at a time today. Accounts are already apart from the game, so they can belong to more than one table.
- Before DoR goes on the internet: HTTPS, sign-in for every player, and limits on uploads and new accounts for each visitor.
- Heroes with two classes.
- More worlds, and a family's own world from a file.
- Walls and doors from Universal VTT maps, picture maps in adventure files.
- An Unraid template in Community Applications.

## Done

- "What next?" steps and story ideas on the Dungeon Master screen.
- Tips that take a player through their turn.
- Background music that follows the story, or the Dungeon Master.
- A shared map for a tablet on the table (`/table`).
- Fog that clears as heroes move.
- Treasure and furniture on maps, letters to the players, and short rests.
- Tool tips, "What's this?", "what now?" for players, and a first-time tour of each screen.
- Fights sized to the party, a gentle first round, death saves that count themselves, and doors that players can ask to open.
- Party poppers and balloons when a hero goes up a level.
- Dark mode, dice that roll as real shapes, and pictures for spells.
- A table map that acts out walks, hits, spells and heals, with a full screen button.
- Whose go it is on every screen, in and out of fights, with ideas for what they could do.
- Press a square to walk there, with a numbered line and a count of the steps left.
- Sound effects for dice, walking, doors, fights and spells, and a **Cast it** button that uses the slot.
- Pick a hero by picture, join with a QR code, shorter tours, and plain-word attacks at 8+.
- The Dungeon Master tells results first, big moments on the table, jobs and cheering for waiting players, and an ending on every screen.
- A story trail that shows when a map is finished, and a count of the steps and attacks left in a turn.
- Players choose what they get at a new level, prompts for each class's special moves, the rule behind each roll, help that fades with practice, a path for new Dungeon Masters, and a hero sheet on paper.
- Screens laid out for play: the table moves in on the action, the phone map follows the hero, an iPad turn page with three choices, and a one-press monster attack.
- A goal for every map, a gold flag that shows the way on, words that link one map to the next, and a hint of the next story at the end.
- Painted pictures come with DoR, and the family can swap any of them for their own.
- Players can try any idea, make friends with monsters, earn stars and learn D&D one card at a time.
- Maps with torchlight, water, weather, small creatures and things to find.
- Heroes in a file of their own, and backups of the whole game that you can go back to.
- Maps from One Page Dungeon, donjon and Universal VTT, and stories pasted in as words.
- Magic items as treasure, and extra books of monsters, items, spells, species and backgrounds from Open5e.
- A DoR badge, and an About box with credits.
- Feats at a new level, and epic boons at level 19.
- A journal that writes itself, a recap at the start of an evening, and the rules in plain words. All three print.
- People with a habit, a want and a secret, a talk before the first game, and a quiet way for players to leave something out.
- Buttons, dice, panels and maps that look like brass, card, leather and wood.
- Badges for players and the Dungeon Master, in a trophy cabinet with a shelf for each kind, one idea to teach next, a path to playing without screens, and no lessons for a Dungeon Master who already knows how.

- Pixel art for characters, things and ground on the map, a tavern table around it, and a name on each screen.
- A last page for a finished story, a shelf of old ones, and dice tables for a Dungeon Master who is stuck.
- Accounts for players, with the heroes they keep and what they have done, and saves that a power cut cannot damage.
- Travel days with weather, jobs and things the heroes notice.
- Mud, ice, water and deep water that slow heroes down, and a table map you can turn round.
- Light and dark, torches, windows, and outdoor maps that can match the time of day.
- Faces in the turn order, house rules, a guide to each class, and a card that picks up where you stopped.
- Maps on paper at one inch a square, with a page of secrets for the Dungeon Master and pieces to cut out.

## Open questions

- Which edition of the 5e rules does the family own: 2014 or 2024?
