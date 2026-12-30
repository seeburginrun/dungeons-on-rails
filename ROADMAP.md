# Roadmap

**Next: play two evenings with real people.** Three jobs are left before version 1, and that one matters most.

The goal: players and Game Master learn roleplaying on rails, then play it with paper and dice, and no tablets or phones. New features should help people need DoR less.

**Version 1 is ready when a family that has never played can start a story, finish it, and want another.** This page sorts what is left with the MoSCoW method: must, should, could and won't. A must is something version 1 fails without.

## Must have

- [ ] **Two evenings with real people**, one of them on paper. Watch, and write down where they stop. The [test games](PLAYTESTS.md) so far used invented players, so nobody knows yet if a real family wants a second story.
- [ ] **A check on real devices:** an Android tablet and phone, an iPad and an iPhone. Join, play a turn, listen to the speaker buttons and keep a hero. Only a browser on a computer has been tested.
- [ ] **A saved game that survives an update.** Update DoR on Unraid with a real game on it, then open that game again.

Fix anything these three turn up that stops a story, before version 1.

**Already done:** a licence for the code, the adventures and the pictures.

## Should have

- [ ] **A shorter wait between turns.** The last test games did not make it shorter. Ask the real players how the wait feels first.
- [ ] **A check on real paper:** print a map, a hero and the paper pieces, and measure the one-inch squares.
- [ ] **An easy install for other people:** a public image, an Unraid template in Community Applications, and an icon that loads.

## Could have

- [ ] Traps from a donjon map as squares that go off. Today they arrive as notes.
- [ ] Shapes for monsters' attacks, such as a dragon's breath. Only players' spells have them.
- [ ] Walls and doors from Universal VTT maps. The picture and grid come in today, and the walls stop nobody.
- [ ] Picture maps, and pictures inside letters, in a saved adventure file.
- [ ] A family's own world from a file.
- [ ] Rule descriptions in each world's words.

## Won't have in version 1

These may come later.

- **Several tables on one server**, each with its own Game Master, PIN and players. DoR runs one game at a time. Accounts are already apart from the game, so they can belong to more than one table.
- **Play over the internet.** It needs HTTPS, sign-in for every player, and limits on uploads and new accounts for each visitor. Until then, DoR stays on the home network.
- **Heroes with two classes.**
- **More worlds.** Space and Neon City came out on 28 December 2026, because the main game has more to build first. They are in git, under the tag `space-and-neon-city`.

DoR will not ship worlds with names that belong to somebody else, such as Star Trek or Lord of the Rings. Those stay in a family's own files.

## Open question

- Which edition of the 5e rules does the family own: 2014 or 2024? DoR uses the free 2024 rules.

## Done

Newest first. The commit history has the rest.

- **December 2026, the map:** press and hold to point, spell shapes before you cast, traps, stairs, messages, private pins, and maps up to 120 by 120 squares.
- **December 2026, the rules:** a list of what is still going, with concentration and an end for each condition.
- **Earlier, the game:** six stories in two worlds, a campaign builder, practice with pretend players, extra books from Open5e, and maps from other tools.
- **Earlier, learning:** help by age, lessons for the Game Master, 17 badges for players, and a path to playing without screens.
- **Earlier, looking after it:** accounts for players, backups, an image for Docker and Unraid, and printing for heroes, maps and rules.
