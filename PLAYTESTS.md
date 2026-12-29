# Playtests

## 29 December 2026: the same twelve tables, after the changes for children

**These were not real people.** The same script played the same invented tables again, after the "should fix" list and the changes for children. **All 12 tables finished a story, and nothing crashed.** Dice and choices fall differently in every game, so small changes in these numbers mean little.

| | Before these changes | After |
| --- | --- | --- |
| Tables that finished a story | 12 of 12 | 12 of 12 |
| Most words on the Dungeon Master's page | 1,103 to 2,016 | 478 to 562 |
| Looks between one turn and the next, middle case | 29 | 30 |
| Crashes | 0 | 0 |

### What it showed

- **Waiting is not shorter.** Players now have a plan to make and something to spot while they wait. The script cannot say whether that makes the wait feel better.
- **One press could take away all the help.** "Turn tips off" sat under "More choices" on a child's turn. Without tips, a child sees only "I am done". At 8+ and 11+, the button is now only at the bottom of the Hero page.

### A run we threw away

The first try finished 10 of 12. The script pressed "Turn tips off" inside a closed box, where nobody could have seen it, so some children skipped turn after turn. It also spent presses on the speaker buttons. We corrected the script, made the change above, and played all 12 again. The table shows that second run. The script no longer presses the speaker buttons, so this run does not test them.

## 29 December 2026: the second blind test, a whole story

**These were not real people.** A new Claude agent, who had not seen the code or the notes, played a 67-year-old Dungeon Master, two players aged 8 and 11, and a tired parent with real dice. It judged only from pictures of the screens.

**They played The Rats of Barrel Inn from setting up to the last page.** It took 220 looks. Setting up took 41 of them.

| Who | Play again? (0 to 10) | The moment that decided it |
| --- | --- | --- |
| Dungeon Master, 67 | 8 | Being asked "Could it go wrong in an interesting way?" |
| Player, 8 | 8 | "17, Hit!", and telling everyone how they beat the rat |
| Player, 11 | 10 | A star turned a failed roll into a new friend |
| Parent | 6 | One attack all evening, and the rat dodged it |

### Fixed after this test

- **Buttons moved as somebody pressed them.** A drawing fault put the buttons of "What next?" in the wrong order, and another player's move could change the box under a finger. The order holds now, and a press in the first half second after a change does nothing but say so. On the last page, your own ending now stays above everybody else's.
- **The story came too late.** It now comes before doors, too many monsters and the dark. On the first map, the letter follows it. Until then, players are told to listen.
- **An attack aimed at a friend.** Friends come last in the list, are marked, and are never picked for you.
- **Nobody told the Dungeon Master that a hero had reached the goal,** when there was no next map.
- **The players' screens said the story was over** before the Dungeon Master had told the ending.
- The box scrolls back to its top after you press a button in it. A beaten monster is named as down. The last page has the story's name, and never praises a hit for 0.

### What worked

- "I want to try...", with the Dungeon Master choosing yes, no or a roll.
- Making friends with a monster counts as a win.
- The number grid for real dice, and something to do while waiting.
- Refreshing in the middle of a fight, and the next story picking up from the last one.

### What it did not cover

A hero falling, a second map, going up a level, an attack roll with real dice, and the Dungeon Master's settings and music. The tester pressed faster than people do, so moving buttons may be rarer at a real table. One refused request on a player's screen has no known cause.

## 29 December 2026: the first blind test

**These were not real people.** One Claude agent, who had not seen the code or the notes, played a parent as Dungeon Master, an 8-year-old, a 13-year-old and a grandparent. It judged only from pictures of the screens.

**No ready-made story was played.** An empty folder went missing from the test game's data, and the Adventures box came up blank with no message. We do not know what removed the folder. The parent made an empty map, added two animals by hand, and the family played one scene and won one fight.

| Who | Play again? (0 to 10) | The moment that decided it |
| --- | --- | --- |
| Parent, Dungeon Master | 3 | An Adventures box with nothing in it |
| Player, 8 | 7 | Throwing fire, and "Hit!" |
| Player, 13 | 7 | A critical hit, though it did only 4 damage |
| Grandparent | 4 | Told about 6 damage when the badger had dodged it all |

### Fixed after this test

- A missing folder no longer hides the ready-made adventures or stops backups. If the list fails to load, the box says so and offers **Try again**.
- When a spell can be dodged, the player hears that it can, and then whether it was. The Dungeon Master's card says so too.
- The badger had no attack to press. Seventeen small animals and other monsters do a flat 1 damage, and DoR had left those attacks out.
- An empty map of your own said "You made it to the end". It now asks what happens there.

### What worked

- The 13-year-old typed "Ride one of the rats", and it became a real roll. The tester called this the best moment.
- Picking a hero, seeing whose turn it is, moving, and the big dice results.
- Refreshing in the middle of a fight lost nothing.

### What it did not cover

Ready-made stories, a monster attacking, a hero getting hurt, healing, resting, doors, chests, real dice, saved heroes, practice mode and sound. The other problems it found are in the [roadmap](ROADMAP.md).

## 29 December 2026: the same twelve tables, after the fixes

The same invented people played again, with the seven "must fix" problems corrected. **All 12 tables finished a story.** Seven did the first time. Dice and choices fall differently in every game, so small changes in these numbers mean little.

| | First time | After the fixes |
| --- | --- | --- |
| Tables that finished a story | 7 of 12 | 12 of 12 |
| Fights lost with every hero down | 11, at five tables | 1 |
| Monster turns that reached nobody, in the four stuck games | 156 of 225 | 12 of 85, 11 of them at table 8 |
| "Search the table" that opened nothing | 18 presses | 0 |
| Crashes | 0 | 0 |

Table 8 finished The Missing Moon Bell and went on to two more stories before time ran out. Table 9, who lost six fights the first time, lost one, chose to wake up as prisoners, and got to the end.

### What it still showed

- **A box that did not close.** After "The players meet them", the box offered the next stranger. Three Dungeon Masters kept pressing, and one put 100 people on the map. The box closes now.
- **Walking into the last fight hurt.** Hugo skipped the rest, and four heroes started the last fight on 1 HP. The button to travel did not warn him.
- **Waiting did not get better.** At the six tables that finished both times, 32 looks passed between one turn and the next. It was 25 before.
- **Some heroes were still down for a long time.** One of Hugo's players was at 0 HP for 186 of 398 looks. He pressed "Next turn" each time.

## 29 December 2026: twelve new tables, the first time

**These were not real people.** Claude invented 12 Dungeon Masters and 60 players, all new to D&D. A script played them in the real app, with six screens open for each game. Each one pressed only what was on their own screen, in their own style. The feedback below is Claude's reading of what happened to them. It shows where the app gets in the way. It cannot show whether anybody had fun.

Time is counted in **looks**: one look is every person checking their screen once. The longest games ran for about 935 looks, and then we stopped them.

| | Dungeon Master | Players | Story | What happened |
| --- | --- | --- | --- | --- |
| 1 | Priya, careful, reads every word | Leo, Maya, Sam, Jo, Theo | Barrel Inn | Stuck for 35 rounds: the last monster was behind a shut door |
| 2 | Gareth, loud, says yes to all of it | Isla, Finn, Noor, Bea, Colin | Moon Bell, then Barrel Inn | Finished one story, then stuck at the same door. Noor lay down for almost half the evening |
| 3 | Ruth, strict and fair | Alfie, Grace, Omar, Tilly, Dev | Dragon Egg | Finished, after losing two fights |
| 4 | Marcus, nervous and slow | Ellie, Kai, Rosa, Ben, Wren | Sleepy Lighthouse | Read the opening story after 675 of 929 looks. Never left the first map |
| 5 | Denise, busy, skips what she can | Archie, Lily, Zane, Hana, Pete | Clockwork Carnival | Finished, the quickest table |
| 6 | Tom, wants battles | Mila, Jack, Sunny, Ade, Robin | Last Ember | Finished, after losing one fight |
| 7 | Olu, gentle, hates fighting | Poppy, Max, Ines, Gran, Yusuf | Barrel Inn | Stuck for 32 rounds at the same door |
| 8 | Steph, sure she knows it already | Nate, Cara, Lou, Vik, Edie | Moon Bell | Lost one fight, then stuck for 23 rounds outside the last room |
| 9 | Hugo, 14, fast and impatient | Bo, Fia, Gus, Nell, Ivy, all 8+ | Dragon Egg | Lost six fights. Never beat the last one |
| 10 | Anneka, likes a list | Joel, Sofia, Mo, Kit, Dot | Sleepy Lighthouse | Finished, the smoothest table |
| 11 | Frank, presses only the gold button, on a tablet | Amy, Raj, Meg, Toby, Una | Clockwork Carnival | Finished, slowly, after losing one fight |
| 12 | Carmen, drama teacher | Luca, Freya, Imani, Will, Skye | Last Ember | Finished |

Seven of the 12 tables finished a story.

### What worked

- All 60 players made a hero, with 7 presses in the middle case. Building one step by step took 21.
- Nothing crashed in 12 games.
- Frank ran a whole story with the gold button and nothing else.
- Olu's and Marcus's players made friends with monsters, and the app counted it.
- A yes-to-everything Dungeon Master and a strict one both got through a story.

### What each kind of person ran into

- **Careful Dungeon Masters** (Priya, Marcus) did what the screen said, and it let them down. The gold button said "Next turn" for 30 rounds while nobody could reach anybody. For Marcus it kept bringing up the next idea before the story.
- **Fast Dungeon Masters** (Denise, Hugo, Tom) ended turns for players who were still choosing. Hugo could start a new fight with every hero still at 0 HP.
- **Players who fight** (Alfie, Vik, Gus) spent long stretches down, with one roll to make each round.
- **Players who talk** (Maya, Rosa, Luca) got the best out of "I want to try". Luca once waited 44 looks for an answer.
- **Shy and slow players** (Noor, Nell) lost turns to impatient Dungeon Masters. Noor spent 444 of 925 looks at 0 HP.
- **Players at four tables** pressed "Search the table. Press it on the map". It asked the Dungeon Master for a roll, and the table stayed shut.
- **Readers** (Theo, Omar) met long pages: Theo's hero page was over seven phone screens tall.

### The numbers behind the roadmap

- In the four stuck games, 156 of 225 monster turns ended with "cannot reach anyone".
- Marcus's players sent 80 ideas. The middle wait for an answer was 11 looks, and the longest was 31.
- Five of the 12 tables lost a fight with every hero down, 11 times in all.
- In a fight with five players, 20 looks passed between one turn and the next.
- 980 turns brought 1,866 "is cheering for you!" messages.
- The Dungeon Master's page grew from about 130 words to between 1,130 and 1,680 by the end.
- 36 times a player was offered Rage while already raging.

### What this cannot tell us

- Whether it is fun, and whether the jokes work.
- How long an evening takes. People talk, laugh and get snacks.
- Whether children understand the words.
- Some numbers are the script's fault: it cheers more than people do, picks at random when it is lost, and never says "hang on" across the table.
