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

Version 1 is ready when a family that has never played can start a story, finish it, and want another. This list comes from [twelve test games](PLAYTESTS.md) with invented new players. The number of tables that hit each problem is in brackets.

### Must fix: these stop a story (built)

The first test games found seven problems that stopped a story: shut doors in a fight, ideas in front of the story, lost fights, heroes who stay down, chests and tables that did not open, a roll box that stayed, and "What next?" out of sight on a tablet. All seven are built. The same twelve tables played again, and every one finished a story.

### Should fix: these make it slow or confusing

1. **Waiting in a fight with five players.** Put all the cheers for a turn in one message. Give people who wait a small thing to decide. Warn a player before the Dungeon Master ends their turn.
2. **Too much on the Dungeon Master's page.** Fold away old rolls and finished parts, so the page stays about as long as it was at the start.
3. **Stories made for three or four heroes.** Let the Dungeon Master say how many are playing, and fit every fight to that before the story starts.
4. **Moves that cannot be used now.** Hide Rage while raging, and moves that need a short rest.
5. **Going up a level.** Add "Pick good ones for me", as the hero maker has, and fix "Pick 1 spells".
6. **Long hero pages on a phone.** Fold the parts a new player does not need yet. The longest was over seven screens.
7. **"You know how to play D&D now" comes too soon.** Wait until they have finished a story.
8. **Going on while badly hurt.** When heroes have few HP left, say so on the button that takes them to the next map, and offer a rest there.

From the first [blind test](PLAYTESTS.md), each seen once:

9. **A monster's panel hides "What next?".** Close the panel when the turn moves on, and when the fight is won.
10. **One player can undo another's friendship.** Ask before an attack on a friend, and tell the table when a friend turns away.
11. **The player's prompt can sit above the top of an iPad.** Bring it into view when the table asks what they do.
12. **The map on a phone is a thin strip on your turn.** Give it more room, and keep messages such as Rage off it.
13. **Hard words for new adults.** "Passive Perception", "1d6+2 bludgeoning" and "Spell save DC 13" need the plain words that younger players get.
14. **Two buttons that end a turn.** Keep one of "Finish your turn" and "I am done".
15. **Attacks with nobody to hit.** Before a map is showing, say that this is practice, or wait.
16. **"Pick an adventure" inside the Adventures box** seems to do nothing. Take it out, or move to the list.

From the second blind test, each seen once unless it says more:

17. **New adults get less help than children.** Explain a word such as initiative before the first roll, at every level, until the player has done it once.
18. **Tips push the gold button out of sight (4 times).** Put the button above the tip, or shorten the tip.
19. **"Next turn" is gold while a player is still choosing.** Make it plain until they have done something.
20. **Presses with no answer.** Say why when a player presses a dark square, or a floor square they cannot walk to.
21. **The last page.** Balloons run behind pale words, and a phone does not show that there is more below.
22. **The first talk asks what players have answered already.** Fill in what they said while making their heroes.

### Before anyone else gets it

23. Play two evenings with real people, one of them on paper. Watch, and write down where they stop.
24. Try it on a real iPad and iPhone, and print a map, a hero and the paper pieces.
25. Choose a licence for DoR's own code and pictures, and add screenshots to the README.

### After version 1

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
- Travel days with weather, jobs and things the heroes notice.
- Mud, ice, water and deep water that slow heroes down, and a table map you can turn round.
- Light and dark, torches, windows, and outdoor maps that can match the time of day.
- Faces in the turn order, house rules, a guide to each class, and a card that picks up where you stopped.
- Maps on paper at one inch a square, with a page of secrets for the Dungeon Master and pieces to cut out.

## Open questions

- Which edition of the 5e rules does the family own: 2014 or 2024?
