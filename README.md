# DoR: Dungeons on Rails

A family table for Dungeons & Dragons, on your own network. The Dungeon Master runs the game from a computer. Kids play on tablets and phones, Android or Apple, in the web browser. They install nothing. The app has dice for everyone, and you can roll real ones when you have them.

**The goal is to play without DoR.** It teaches the players and the Dungeon Master what to do on a turn, how the dice work and how to tell a story together. Then you put the tablets and phones away and play D&D with paper, pencils and dice. The **Party** tab shows how close you are.

<img src="docs/pictures/dm.webp" alt="The Dungeon Master screen in a fight. The map shows two heroes and two giant rats, the turn order runs along the top, and a panel says it is Fern’s turn.">

## Guides

[The roadmap](ROADMAP.md) lists what comes next.

1. [Start DoR for the first time](docs/start.md): run it, get the players in and pick a story.
2. [Play a game](docs/play.md): one evening, from the first words to the last.
3. [Get better, and need DoR less](docs/progress.md): levels, badges, accounts, and playing on paper.

The rest of this page explains each part of DoR.

## Start it

You need Node.js 24.2 or later, and nothing else.

1. Run `npm start` in this folder.
2. Open <http://localhost:8770/dm> and choose a PIN.
3. Point each tablet or phone's camera at the QR code in the **Party** tab, and press the link. If it does not open, press **Try another** under the code. To put DoR on the home screen, see [the start guide](docs/start.md#3-get-the-players-in).

If a tablet or phone cannot connect, allow Node.js through Windows Firewall on private networks.

## What each screen does

| Dungeon Master (`/dm`) | Kids (`/`) |
| --- | --- |
| Draw maps, or upload a picture | See the part of the map you have cleared |
| Fog, hidden monsters, 341 ready-made monsters | Pick a hero by picture in three steps, or build one part by part. Type your own name, or turn it into a legend such as Moonlit Badger |
| Ask for a roll, with your own words for success and failure | Roll the app's dice, or tap the number on their real die |
| Turn order, HP, conditions, automatic damage and healing | Hero sheet, spells, bag, notes and "Your turn!" |

The app rolls until somebody presses **I have real dice** on a roll. Then that device asks for the number on their die. Each device remembers, so one player can use real dice while another uses the app's. Bonuses are always added for you.

<p>
<img src="docs/pictures/pick-a-hero.webp" alt="A phone showing Pick a hero, with a picture and one line for each class." width="260">
<img src="docs/pictures/roll.webp" alt="A phone after a roll: a gold twenty-sided die, and the total, 11, from 9 plus 2." width="260">
<img src="docs/pictures/waiting.webp" alt="A phone while another player has their turn, asking what this player will do next." width="260">
</p>

## Play levels

Each hero has a play level: 8+, 11+, 14+ or Adult. It changes how much the hero's screen shows and explains. The hero stays the same, so you can change the level at any time from the hero's sheet on the Dungeon Master screen. Monsters and items are the full versions at every level.

Before a fight, the **Table** tab shows how hard it is for the heroes on the map.

**A voice for anyone who does not read yet.** At 8+, a speaker button sits on questions, letters, moves and tips. Press it, and the device reads that box out loud. Press again to stop. It uses a voice that is already on the device, so the words go nowhere. Anyone can turn the buttons on or off at the bottom of the **Hero** page, under **Change how this screen looks and sounds**.

## Adventures

Select **Adventures** on the Dungeon Master screen to add a ready-made one, or import a file. Each scene becomes a map with its monsters, a story to read out, notes for you and rolls to ask for.

<img src="docs/pictures/adventures.webp" alt="The list of ready-made adventures, each with its level, its number of maps and an Add button." width="720">

**What next?** at the top of the **Table** tab suggests the next step, with words to say and a button that does it. Press **Give me a story idea** when things slow down.

The first time you open each screen, a tour of three or four steps shows you around. Tips explain the rest when it first comes up. To see the tour again, open **Settings** on the Dungeon Master screen, or press **Show me around** at the bottom of the **Hero** page. To find out what something does, press **What's this?** (or **?** on the players' screens), then press the thing. With a mouse, you can also rest the pointer on it.

An adventure is a JSON file. The ones in [adventures](adventures) are original to DoR and show the whole format. Each `map` row is a line of letters:

| Letter | Ground | Letter | Ground |
| --- | --- | --- | --- |
| `f` | Floor | `#` | Wall |
| `g` | Grass | `D` | Door |
| `d` | Dirt | `t` | Tree |
| `w` | Water | `0` | Nothing |
| `l` | Lava | `p` | Deep water |
| `m` | Mud | `i` | Ice |
| `W` | Window | | |

Monster names are the ids in [monsters.json](monsters.json). For your own monster, give `name`, `ac` and `hp` instead.

Each scene has a `goal` that the players see, words to `read` when they arrive, and words for `out`, when they leave. `exit` is the square with the gold flag. The last scene also has a `teaser` for the next story.

A scene can also have `props`, which are things on the map with treasure inside, and `letters` to hand to the players. The kinds of thing are `chest`, `barrel`, `table`, `campfire`, `bookshelf`, `bed`, `statue` and `cart`.

## Trying anything

Press **I want to try...** and say your idea. The Dungeon Master gets a card with it and picks: it works, roll for it, or not this time. The card suggests which roll fits, and how hard to make it.

- Monsters can become friends. A friend counts as dealt with, the same as a beaten monster.
- The Dungeon Master can give a star for playing a hero well. It buys one more go at a bad roll.
- **New idea** cards teach one piece of D&D at a time, when it first happens to that player.

## Taking a turn

When it is a player's turn in a fight, their screen asks **What do you want to do?** They can pick these in any order:

- **Move:** press a bright square, or drag the hero there. Squares out of reach go dim, a row of marks counts the steps left, and a numbered line shows the way. Going back is free until they press **I am done**. Out of a fight there is no limit.
- **Attack:** or press a monster on the map to aim at it, then pick what to use.
- **Something else:** cast a spell, dodge, hide or help a friend. They get one main thing: this or an attack. **Heal** joins the first choices when somebody they can heal is at half HP or less.
- **I am done:** ends the turn.

At 8+ and 11+, the screen shows up to three big buttons with pictures, and the best one is gold. The rest is under **More choices**. If they press **I am done** too soon, it asks them to press again.

<img src="docs/pictures/turn.webp" alt="A tablet on a player’s turn. The choices are on the left, and the squares the hero can reach are bright on the map.">

**While they wait,** players choose a plan for their next turn, such as **Help Kit**. It comes first when their turn starts. Then they get something to spot, such as how many monsters can still fight. **Ask if they are finished** on your screen gives a slow player a nudge before you move on.

On a tablet, their turn fills the hero page with a big portrait and only these choices. **Show my whole page** brings the rest back. On a phone, the map follows the hero. **See it all** shows everything they have seen, and pressing it again goes back.

Hits and heals count by themselves, for heroes and monsters. For anything else, such as a fall, open **Change HP by hand** on the hero's page. The nearest target is picked first, so check it before you roll. A friend is never picked, and an attack on one asks first. **Heal** covers healing spells, Second Wind, Lay On Hands and any healing potion in the bag. It uses up the spell slot, the potion or the hero's daily uses, which come back after a long rest. When a monster can dodge a spell, press **Roll its dodge for me**, or roll a real d20 and press what happened. A message tells players when their HP changes, until their tips are off. If someone should take less, use **Heal** on their piece. Damage that can be dodged waits for you to press **Take** or **Half**.

The Dungeon Master sees what they chose and what it means in the rules. Walls, shut doors and the hero's speed stop players, but not you: you can drag any piece anywhere. Players at 14+ and Adult can press **Turn tips off** on their turn. Anyone can turn tips off or on at the bottom of the **Hero** page. To turn tips off for older players or for everyone, open **Settings** on the Dungeon Master screen and use **Who gets turn tips?** It goes by the play level of each hero.

## Ground that slows you down

Each square of water, mud, ice or deep water uses two steps. The rules call this difficult terrain. Monsters that fly ignore it, and monsters that swim ignore water.

- **Ice:** a hero who steps onto it makes a Dexterity save of 10 or more, or falls over. Getting up uses half their steps for the turn.
- **Deep water:** a hero who gets in rolls Athletics, 10 or more, to keep their head up. You decide what the water does if they fail.

In a fight, DoR asks for the roll once a turn. Between fights it stops asking once the hero has managed it on that map. To add slow ground to your own map, open **Map tools** and press **Paint**.

## Light and dark

Tick **Dark** in **Map tools** to make a map dark. Heroes see what is near a light, and heroes with darkvision see a little further. A player presses the torch button to light one. Windows let light in, and you can see through them, but you cannot walk through them. In a map file, `W` is a window and `"dark": true` makes the scene dark. The Sleepy Lighthouse uses both.

To match the light outside your own window, open **Settings** and tick **Match the light outside**. Outdoor maps then turn gold at sunset and blue at night, by the clock on each screen and the time of year. It only changes the look. It is off until you turn it on.

## Days on the road

Press **Travel days** on the **Table** tab to play a journey one day at a time. DoR picks the weather, each player picks a job for their hero, and each can say one thing their hero notices. You choose what they meet. Each day adds a line to the journal, and a night's sleep gives everybody their HP back.

## When you are stuck

Press **I am stuck** on the **Table** tab. Roll a die to answer yes or no, or to find out what goes wrong or what happens next. You can print the same tables and use them with real dice.

## Fights that fit your party

When you add a ready-made adventure, say how many players you have. DoR then sets the weakest monsters aside, or makes a strong one weaker, before the story starts. If the party changes later, **What next?** offers to do the same again. **Bring back** on the **Table** tab undoes both. Hidden monsters stay out of a fight until you show them, or until they are the only ones left.

**Gentle start to fights** is on from the beginning. In round one, a hit that would drop a hero leaves them on 1 HP, so everyone gets a turn. Turn it off in **Settings**.

When a hero falls, their screen asks for a death save on each of their turns, and DoR counts the good and bad rolls. After three bad ones, you decide what happens to them. A friend who can wake them sees that as their first idea. While they wait, they can shout to a friend: that gives the friend a star, which lets them roll a die again. **What next?** tells you when somebody has been down for two rounds.

If every hero falls, the story goes on. Choose what happens: they try again against a weaker enemy, somebody rescues them, or they wake up as prisoners.

## Magic items and more monsters

DoR comes with every monster and all 760 magic items in the free 2024 rules. To hide a magic item, press a chest on the map, then open **Magic items**. Players can read what an item does in their bag. A `+1`, `+2` or `+3` weapon, suit of armour or shield adds its bonus by itself while the hero uses it.

For more, open the **Monsters** tab and press **More from Open5e**. It adds whole books from [Open5e](https://open5e.com), a free library: four of monsters, about 1,700 in all, one of about 1,000 magic items, two of spells, 241 in all, and Tome of Heroes, with 9 species and 19 backgrounds to make heroes from. Each is fetched when you add it, and stays in `data/books`. These monsters have drawn faces, and they were written for the 2014 rules. DoR changes Tome of Heroes to fit the 2024 rules: its species no longer raise ability scores, and DoR chose three scores and a feat for each background. Its shade and drow are left out. The powers show as words on the hero sheet, for you and the player to use. A book has to stay while a hero comes from it.

When you add a book of spells, players find them under **Magic** > **Choose spells**, each with the name of its book. They borrow pictures from spells that look alike. **Pick good ones for me** chooses from the free 2024 rules first. If you take the book off, its spells disappear from the heroes who know them, and come back when you add it again.

## Growing into the full game

- To level up, press **Everyone can go up a level** on the **Party** tab, or leave the box ticked when you finish a story. Each player sees what they get and picks the rest: a feat (which can be ability points), skills to be an expert in, a way to fight, cantrips and spells. **Pick good ones for me** does it for them. If a player is away, press **Choose for them**.
- Heroes pick a feat at levels 4, 8, 12 and 16, and an epic boon at 19. Some classes get more. DoR adds up ability points, skills, armour, initiative and Magic Initiate spells for you. For the other feats, the hero's page says what to do, and the player does it.
- On a hero's turn, their screen points out a special move that fits, such as Sneak Attack when a friend is next to the monster. The app adds the dice for Sneak Attack, Hunter's Mark and Rage, halves the damage a raging hero takes, and gives the turn back for Action Surge. For the others, the player tells you what they do.
- At first a button says "Roll a d20 and add 5". After a few rolls it says "This uses Athletics: d20 + 5", and later where the 5 comes from. The Adult play level leaves this out.
- Tips get shorter once a hero has moved, attacked or cast a few times. **Explain more** brings them back for that turn.
- You have a path too: run a ready-made story, change one thing in it, then write one scene. DoR shows it when a map is finished, and under **Adventures**. To hide it, open **Settings** and pick **I know how to run a game**.
- **Print this hero**, at the bottom of a hero's page, prints one sheet with every number for a night without screens.

When a hero goes up a level, party poppers and balloons go off on their screen and on the table map. On a device set to show less motion, the balloons stay in place and only sway.

## Treasure, letters and rests

- **Treasure:** open the **Things** tab and press a chest, a barrel or anything else to put it on the map. Drag it into place, then type what is inside or press **Fill it for me**. A player opens it by standing next to it and pressing it. Then everyone can see what is inside, share out the gold and put things in their bags.
- **Letters and pictures:** on the **Notes** tab, press **Send a letter or picture**. It opens on the players' screens, for everyone or only the heroes you pick. Players can read it again in their **Bag**. Choosing who gets a letter is not a lock, because any device can play as any hero.
- **Rests:** press **Rest** at the top. In a short rest, hurt heroes roll dice on their own screens to get HP back. After a long rest, they get everything back.

The ready-made adventures have treasure and letters in them already. An adventure you added before this version does not change, so add it again to get them.

## Off the rails

These steps on the **Party** tab lead to a night without screens:

1. Every player learns the six ideas that every game needs, such as ability checks and Armour Class.
2. You find some dice. One set is enough to share. If you have none yet, keep one phone out, open at its **Dice** tab.
3. You print each hero.
4. You print the maps. See below.
5. You play one evening with the screens off, then press **We played without screens**. Everyone gets the last badge.

### Maps on paper

Pick a map, open **Map tools** and press **Print this map**. You choose what comes out:

- **The map for the players**, in squares of one inch over several A4 pages, or small on one page. It never shows hidden monsters or things. Tick **Only the part they have found** to leave out the rest.
- **A page for you**, with a number on every monster, a letter on everything that can hold treasure, and the words, rolls and notes for that map.
- **Paper pieces** of the heroes and monsters. Cut them out, fold them, and they stand up.

Print at actual size, or 100%. **Fit to page** makes the squares too small.

## Badges

<img src="docs/pictures/badges.webp" alt="A new player’s trophy cabinet, with a shelf for each kind of badge." width="720">

- Players earn badges for learning the big ideas of D&D, and for what they do: a first hit, healing a friend, trying their own idea. New ones pop up on their screen and on the table map. They stand in a trophy cabinet, which opens from the hero's page. A badge they do not have yet is dim, and pressing it says how to win it. A full shelf wins a cup. On the table map, **Trophies** shows everyone's cabinet. The badges stay with a hero you save as a file.
- You earn badges too, for lessons you finish and for good Dungeon Mastering, such as saying yes to an idea. They belong to the table, so all your campaigns share them. Open your cabinet, and each player's, from the **Party** tab. A practice game earns one badge, **Dress rehearsal**.
- **Teach this next**, on the **Party** tab, names one idea that somebody has not met yet and tells you how to make it happen. Below it you see what each player has learned.

## Learning to be the Dungeon Master

DoR asks once if you have run a game before. If you have, it hides the lessons and the badges for learning. The players still learn on their own screens, and you still see what to teach them.


Each step on the **Table** tab comes with a short lesson, such as when to ask for a roll or what to do when a hero falls. Press **Got it** and that lesson does not come back. In practice mode, each question from a pretend player comes with a hint on how to answer it, and the roll that fits. To turn lessons off, or see finished ones again, open **Settings** and use **Help for you**.

## Worlds and campaigns

A world changes the names, colours and monsters. The rules underneath stay the same, so heroes and saved games work in all of them. Pick one in **Settings**:

- **Fantasy**: swords, spells and dragons.
- **Epic Quest**: myths, giants and the fate of the world.

Adding an adventure from another world switches the table to it. Rule descriptions keep the wording of the fantasy rules.

To run several campaigns, open **Settings** and press **Other campaigns**. Each one has its own heroes, maps, notes and progress. Swapping changes every screen at once.

## Make your own adventure

1. Press **New map**, and draw it with **Paint**.
2. Add monsters from the **Monsters** tab, and drag them into place.
3. On the **Table** tab, press **Write the story**. Fill in the goal, what to read out, your notes, rolls, music, where the heroes go next and where the gold flag stands. Lessons explain what makes each part work.
4. Press **Adventures**, then **Save as an adventure**. It joins your list, or downloads as a file to share.

To start from a ready-made adventure, add it, change it and save it under a new name. If you use a local AI model, the story editor can write a first draft. Your adventures are plain files in `data/adventures`. Maps made from a picture cannot be saved as adventures yet.

## Bring in other people's maps and stories

Open **Map tools** > **Adventures** and press **Bring one in**. DoR shows you what is in the file first, and you untick anything you do not want.

- [One Page Dungeon](https://watabou.github.io/dungeon.html) makes a small dungeon with a story. Export it as JSON.
- [donjon](https://donjon.bin.sh/5e/dungeon/) makes bigger dungeons with monsters, traps and treasure. DoR shows up to 60 by 60 squares, so pick a small or medium one, and download the JSON.
- Dungeondraft and other map makers can save a map as Universal VTT (`.dd2vtt`, `.uvtt`). DoR uses the picture and its grid. The walls do not stop anyone yet.
- For an adventure in words, paste it in or choose a `.md` or `.txt` file. Each chapter becomes a plain room. DoR finds the monsters, rolls and gold, and hides them on the map until you want them.
- A file somebody saved from DoR.

Choose several files at once to make a campaign. DoR links them in the order of their names. When it does not have a monster, something of the same strength stands in, and your notes say which. Bring in only what you are allowed to use.

## Ending a story

When you end the last map of a story, everybody gets a last page: what the heroes did, their best moments, and a line from each player about what their hero does next. DoR keeps the finished stories, and you can print them.

## Coming back after a break

Open the Dungeon Master screen a few hours or days after you stopped, and it says where you were: the map, the goal, the last things that happened, and how each hero is doing. Press **Continue** to carry on.

## The journal, and "Last time"

- DoR writes the journal while you play: places, goals, fights, friends, treasure and good ideas. Players add people and clues from their **Bag** tab, and you add yours on the **Notes** tab. Everyone can read it, so DoR leaves out hidden monsters and private letters.
- When you come back three hours or more after the last line, **What next?** offers a recap. Ask the players what they remember first. Then change the words if you like, and read them out or show them on every screen. On the **Notes** tab, **Last time…** opens it whenever you want.
- **Print the journal** puts the whole story on paper, with empty lines to carry on by hand.
- The journal starts from the day you update DoR. Earlier evenings are not in it.

## People you did not plan

Players love to talk to somebody you never thought about. Press **They talk to somebody new**, under **What next?**, and you get a name, a face, a habit to act out, something they want and something they hide. Press **Someone else** for another one, or change any word.

- **The players meet them** puts the person on the map as a friend, and writes the name and the habit in the journal. Only you see what they want and hide.
- **Keep for later** puts them in your list. You can bring anyone back from there.
- They do not count as a monster, unless a hero attacks them.

## Talk before you start

Before the first map of a new game, **What next?** offers a talk of about 15 minutes. It gives you the questions to ask: what kind of story, what to leave out, why the heroes know each other, and how you play. What you agree goes at the top of the journal. You can skip it, or open it later on the **Notes** tab.

Each player also has a **Leave something out** button at the bottom of their Hero page. It tells you what they do not want in the story, and does not say who asked. That list stays for every campaign, until you take something off it.

## The rules on two pages

Press **How to play** to read the rules in plain words, or to print them for the table. You find it on a hero's page, in the journal, and on the **Notes** and **Party** tabs.

**How to play a wizard**, or any other class, is on the hero's page and in the hero maker. It says what to do on a turn, what to watch for and what comes later.

**House rules** keeps your family's own rules. The Dungeon Master writes them on the **Notes** tab or picks some that other tables like. Players can read them, every campaign shares them, and you can print them.

## Whose go is it?

Every screen says whose turn it is, and gives two or three ideas that fit the map right now, such as **Use Fire Bolt on Goblin Minion 1**. In a fight the next hero is told to get ready. Outside a fight, press **Ask Kit next** on the Dungeon Master screen to go round the table. Anybody can still join in. On a player's own screen the ideas are buttons. Players can ignore them and say something else.

The ideas follow the tips setting for each age, and **Help for you** in the Dungeon Master's Settings.

## Practise on your own

To rehearse without the family, open **Settings** on the Dungeon Master screen and press **Practise on your own**. Use your own heroes or four ready-made ones. You run the story and the monsters, and the app plays the heroes.

- In a fight, the heroes roll, move, attack, heal and end their turn by themselves. Press **Pause the players** to stop them.
- Between fights, press **What do the players do?** They walk somewhere together, or one of them asks you something. They also walk by themselves after a little talk, and no two rolls come one after the other. When they ask to open a door, press **Open the door** to let them through.
- The box **What do you say to them?** starts with words you can use: the scene first, then an answer to the last player. Change them, or press **Say it**. When a player needs a roll, **Say it** asks for it. Turn the lessons off to start with an empty box.
- Say it in your own words when you can. One of them reacts, and you get a tip on what you said.
- **Who plays how** makes each one careful, reckless, helpful or easily distracted. To play a hero yourself, pick **Played by a person**.
- **End practice** brings your real game back exactly as it was. Nothing from the practice is kept, including anything someone does on a tablet or phone.

The Dungeon Master screen must stay open, because it runs the pretend players. They use weapons, cantrips, healing spells and potions, but no other spells.

### AI players (optional)

Without any AI, the pretend players react to words they know. For players that understand what you say, use a free AI model on your own computer:

1. Install [Ollama](https://ollama.com/download).
2. Get a model: `ollama pull gemma4:e2b` (4.6 GB, for a graphics card with 8 GB).
3. In a practice, open **AI players** and pick the model.

The model only talks, suggests a roll and gives you tips. Fights, dice and walking still follow the built-in rules. It is told what the players can see, never your notes or hidden monsters. If it does not answer, the built-in players do. The first answer takes longest, because the model has to load.

If Ollama runs on another computer, type its address under **AI players**, such as `http://192.168.1.10:11434`. DoR in Docker cannot use `localhost` for this. You can also set the `OLLAMA_URL` variable.

## Light and dark

Each screen follows its device. To choose for yourself, use **Colours on this screen**, in **Settings** on the Dungeon Master screen or at the bottom of a player's **Hero** page. The choice stays in that browser. The table map follows its tablet.

## Doors and walls

Players walk round walls and stop at shut doors, in a fight or out of one. To open a door, a player stands next to it and presses it. You then choose: open it, leave it shut, or say it is stuck and ask for a roll. If the roll works, the door opens by itself. You can also open or shut any door by pressing it on your map with the **Move** tool. When a fight starts, DoR opens any shut door between the heroes and the monsters, so that both sides can reach each other. On a picture map, DoR cannot see the walls in the picture, so nothing stops players there.

## My view

On a drawn map, each player gets a small picture of what their hero sees, like an old dungeon crawler. The arrows turn the hero and walk one square forward. It obeys the fog, walls and doors. **Hide** tucks it away. Picture maps do not have it, because DoR cannot see the walls in a picture.

## Fog

Heroes clear the fog as they move. They see up to 40 feet, but not through walls or shut doors, and opening a door shows what is behind it. Squares stay clear once seen. To keep a monster secret in a room they can see, press it and use **Hide from kids**. On a picture map, heroes clear only 10 feet around them, because DoR cannot see the walls, so rub away the rest yourself.

Fog drifts, thins out when you clear it and rolls back when you cover it. It stays still on a device set to show less motion. On Windows, that setting is **Settings > Accessibility > Visual effects > Animation effects**.

On a monster's turn, the gold button on the **Table** tab says what it can do: move towards a hero, attack, then **Next turn**. One press rolls the attack, the damage and any dodge, and takes the HP off. To roll real dice, choose **Roll it with my own dice**. It picks the nearest hero and the hardest hit that reaches. You can do something else instead. If a hero attacks before a fight has begun, it suggests starting one.

In a fight, the turn order runs along the top of the map. Press a name to see that piece. Several monsters of the same kind get numbers, on the map and in the turn order. The fog, paint and other map buttons stay out of the way until you press **Map tools**.

## A map for the whole table

<img src="docs/pictures/table.webp" alt="The table map. The turn order shows at the top and bottom, turned to face both sides of the table.">

To lay a tablet on the table as a shared map, choose **The map on the table** in the **Party** tab and point its camera at the code. Or open `/table` on it, such as `http://192.168.1.20:8770/table`. It shows only what the players may see, follows the map you show them, and lets them move any hero. It moves in on the part you are playing in, and shows each roll the players may see in large numbers. In a fight, only the hero whose turn it is can move. **Turn the map round** spins the map half way, for a tablet or a screen that faces the other side of the table. The names turn too, so the people sitting there can read them. Each device remembers its own choice.

The pieces act out what happens: they walk, lunge, throw, cast, dodge, fall over and cheer, with the damage in large numbers. This works even on a device set to show less motion. To turn it off, press **Stop the moving**. **Full screen** hides the browser's bars. An iPhone does not have it.

To stop the screen going dark, plug the tablet in and change its screen timeout while you play. On Android, look for **Screen timeout** in the display settings, and pick the longest time. On an iPad, set **Settings** > **Display & Brightness** > **Auto-Lock** to **Never**. On an iPad you can also open the map without the browser bars, with **Share** > **Add to Home Screen** in Safari.

## Telling the story

<img src="docs/pictures/story.webp" alt="The Dungeon Master screen at the start of a map. The panel shows the goal, what is left to do, and the words to read out.">

- When a player answers your roll, they see their number and "Look at your Dungeon Master!". Your screen says if it worked, with words to read out. Press **I have told them**, and their screen shows it too. To show results at once, clear **I tell the players how their rolls went** in **Settings**.
- Each map has a goal, such as "Get Granny's recipe back". The players see it above their map, and you see it at the top of the **Table** tab with what is left to do. A gold flag marks the place to go, and an arrow points to it when it is out of view.
- A map is finished when the monsters are beaten. If the heroes got there with a trick, kind words or sneaking, press **They reached the goal**. Each screen then says so, and the flag shows the way to the next place.
- Your gold button takes all the heroes to the next map, with words to read out that lead there. The screens show the name of the new place and its goal. After the last map, the button finishes the story, with a hint of the next one.
- The player's screen, the table and your screen all count the steps and attacks left in a turn. A monster's count comes from its Multiattack.
- The table screen fills with a picture when the heroes meet monsters, roll a natural 20, win a fight or finish a map.
- Waiting players get a small job that changes each turn. They can also cheer for a friend or boo a monster.
- **Finish the story**, or **Rest** > **Finish for today**, shows each hero's best moment, the treasure and your "Next time..." on every screen.

## Music and sounds

Press **Music** on the Dungeon Master screen to pick a mood, or choose **Follow the story**: battle music in a fight, and music that suits the players' map the rest of the time. DoR makes the music up as it plays, so nothing is downloaded.

It plays on the Dungeon Master screen. To play it from a tablet on the table instead, press **Turn sound on** on that tablet, then clear **Play on this screen** in the **Music** box.

Dice, footsteps, doors, hits, monsters falling and every spell have a sound. The Dungeon Master's screen and the table play them all. A player's screen plays what happens to their own hero. A roll's result is heard only after the dice land, and secret rolls and hidden monsters are silent. Set **Sound effects volume** in the **Music** box, or turn sounds off for one tablet or phone at the bottom of its **Hero** page.

A tablet or phone stays silent until somebody touches its screen once.

To use your own track, save it in `data/uploads/music` with a mood as its name, such as `battle.mp3`, then restart. The names are `calm`, `tavern`, `forest`, `cave`, `spooky`, `storm`, `magic`, `battle` and `victory`. MP3, M4A, OGG and WAV work, but Safari may not play OGG.

## Life on the map

Torches glow, water moves, and small creatures run from the heroes. Outside there is weather: leaves in the woods and snow in the north. Press the map to make a splash or scare a mouse.

Something twinkles on most maps. A hero who stops there picks up an odd little thing, which goes in their bag. To turn that off, open **Settings** and clear **Small things to find on maps**.

Each screen follows its own device's motion setting. If your maps stand still, animations are off on that device. Choose **Moving** under **Moving pictures on this screen**.

## Pictures

DoR comes with about 980 painted pictures: monsters, heroes, items, spells, ground, furniture and decorations, in the styles of the two worlds. It also has about 500 small pixel pictures for the map: every hero, monster, chest, barrel and decoration. DoR draws the ground, trees and doors in the same big pixels. The pictures are in [art](art).

To see round portraits and painted furniture on the map instead, open **Settings** and clear **Pixel art on the map**.

### Use your own

1. On the Dungeon Master screen, open **Settings** and press **Use our own pictures**.
2. Pick a kind of picture, and type a name to find one.
3. Press **Change** and choose a drawing, a photo or any other picture. Every screen updates straight away.

**Put back** deletes your picture and brings back the one that came with DoR. DoR keeps your pictures in `data/uploads`, which git ignores, so they never reach GitHub and an update cannot overwrite them. Everyone at the table can see them.

To give one hero their own picture, open that hero's page and use **My picture**.

### Add many at once

Save the files in these folders, then restart. Use PNG, JPEG or WebP. Square pictures about 512 pixels wide look best.

| Folder in `data/uploads` | Name each file after | Example |
| --- | --- | --- |
| `monsters` | The id in [monsters.json](monsters.json) | `owlbear.png` |
| `heroes` | Class and species | `wizard-elf.jpg` |
| `pieces` | The same names as `monsters` and `heroes`, or world, `prop` or `decor`, and thing, as PNG with a see-through background | `wizard-elf.png`, `fantasy-prop-chest.png` |
| `items` | Words in the item's name | `key.jpg` is used for "2 silver keys" |
| `spells` | The spell | `fire-bolt.jpg` |
| `ground` | World and part: `floor`, `grass`, `dirt`, `water`, `lava`, `wall`, `bricks`, `door` or `tree` | `fantasy-floor.jpg` |
| `props` | World and thing, with a see-through background | `fantasy-chest-open.png` |
| `decor` | World and decoration, with a see-through background | `fantasy-flowers.png` |

A species from Tome of Heroes has one picture for every class, such as `toh-catfolk.jpg`. For another world's monster, hero or item, put the world first: `epic-owlbear.jpg`, `epic-wizard-elf.jpg` or `epic-longsword.jpg`. Where Epic Quest has none of its own, it borrows the fantasy one.

### Paint a new set

The prompt files make nine pictures at a time in an image generator such as ChatGPT: [monsters](portrait-prompts.md), [heroes](hero-prompts.md), [items](item-prompts.md), [spells](spell-prompts.md), [ground](map-prompts.md), [furniture](prop-prompts.md), [decorations](decor-prompts.md) and [the other worlds](world-prompts.md).

1. Save each finished sheet in `data/sheets` under the name in the prompt file, such as `sheet-01.png`.
2. On Windows, run `npm run portraits` to cut the sheets up. To cut up one kind only, add its name: `npm run portraits -- piece`. The results go in `data/uploads`, so they replace the pictures that came with DoR.
3. Restart DoR.

If you have Codex signed in with a ChatGPT account, `npm run art item-03` paints one sheet for you. Without a name, `npm run art` paints every sheet that is not in `data/sheets`. On a new copy of DoR that is all of them, at about a minute each, and it uses your ChatGPT allowance.

## Keep your heroes and your game

A player can keep favourite heroes in an account. They press **Keep this hero** at the bottom of the hero's page, then pick a nickname and a secret code. DoR never asks for an email address. The account saves the hero after each change, and adds up the badges and ideas from every hero it has kept. On the first screen, **Bring to the table** puts a kept hero into the campaign you are playing now. A practice changes nothing in an account.

If somebody forgets their code, open **Settings** > **Players' accounts** and press **New code**. An account protects the kept copy only. While a hero is at the table, any device can still play them.

To take a hero to another server, press **Save this hero**. The file holds the sheet, the bag and their picture. To use it, in this game or a friend's, press **Bring a saved hero** on the player's first screen or in the **Party** tab. They arrive rested, at the level they were.

DoR backs up the whole game every hour while you play. Open **Settings** > **Backups** to:

- make one now
- go back to an earlier one, which backs up the game you are leaving first
- download one, with your heroes' pictures inside, or open one you downloaded

The newest 20 stay in `data/backups`, along with every backup you make yourself. A backup never holds your PIN, or the players' accounts. Accounts are in `data/accounts.db`, and each backup also puts one fresh copy in `data/backups/accounts.db`. To go back to that copy, stop DoR and copy it over the first one.

DoR writes each save fully to the disk before it replaces the last one, so a power cut costs you the last thing you did at most.

## Good to know

- **Keep it on your home network.** Only the Dungeon Master screen has a PIN. Any device can play as any hero.
- With a picture map, kids see fog over it, but the tablet or phone downloads the whole picture. Drawn maps do not have this gap.
- Heroes start at level 1. To put a level, a score or a condition right by hand, use the hero's sheet on the Dungeon Master screen.
- When a hero casts with a bigger spell slot, roll the extra real dice and type the total.
- Everything is saved in `data/`. Copy that folder to keep all of it, including adventures you made and pictures you swapped. If `state.json` is ever damaged, DoR stops and tells you which backup to use.
- Forgotten PIN: stop the server, run `node server.js --reset-pin`, then start it again.

`PORT` and `DOR_DATA` change the port and the save folder. `DOR_PIN` sets the Dungeon Master's PIN each time DoR starts, and replaces the saved one. A new PIN signs every Dungeon Master screen out. DoR does not start if it is shorter than 4 characters.

## Put it on Unraid

1. While the image is private, sign in to GitHub's image store once. In the Unraid terminal, run `docker login ghcr.io -u YOUR_GITHUB_NAME`. For the password, use a token with only `read:packages`.
2. Copy [deploy/dungeons-on-rails.xml](deploy/dungeons-on-rails.xml) to `/boot/config/plugins/dockerMan/templates-user/my-dungeons-on-rails.xml` on the server.
3. Go to **Docker** > **Add Container**, pick **dungeons-on-rails** under **Template**, type a PIN in **Dungeon Master PIN**, and press **Apply**.
4. Turn on **Autostart** for it in the Docker list.
5. Open `http://SERVER_IP:8770/dm`, with your server's address, and type your PIN.

To change the PIN, edit the container, type a new one and press **Apply**. Unraid keeps the PIN as plain text in its template, so do not reuse one that protects something else.

Your game is in `/mnt/user/appdata/dungeons-on-rails`. To move a game from another computer, download a backup there and open it here, both in **Settings** > **Backups**. To make a new image, run the **image** workflow on GitHub, then update the container in Unraid. The icon stays blank while the repository is private.

## Work on it

`npm run dev` restarts on changes and `npm test` runs the tests. If you use Claude Code, `/table-test` plays the game as a table of new people and looks for places where they get stuck. The steps are in [SKILL.md](.claude/skills/table-test/SKILL.md). [game.js](game.js) holds the game and decides what kids may see. [public/rules.js](public/rules.js) holds the D&D maths. `node scripts/build-srd.mjs` rebuilds the rules data.

## Credits

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at <https://www.dndbeyond.com/srd>. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at <https://creativecommons.org/licenses/by/4.0/legalcode>. The data comes from [5e-bits/5e-database](https://github.com/5e-bits/5e-database), shortened and reformatted. The magic items come from [Open5e](https://open5e.com). DoR is not affiliated with Wizards of the Coast.

The pictures in [art](art) were made for DoR with ChatGPT.

Also included: Preact (MIT), htm (Apache 2.0) and the Alegreya, Bitter and Grenze Gotisch typefaces (SIL Open Font License). Icons made by Delapouite, Lorc, Kier Heyl, Cathelineau, Carl Olsen, Sparker, Caro Asercion, DarkZaitzev, Skoll, Sbed and Faithtoken, from <https://game-icons.net>, under the [Creative Commons Attribution 3.0 licence](https://creativecommons.org/licenses/by/3.0/), recoloured and combined into one file. The other licences are in [licences](licences).
