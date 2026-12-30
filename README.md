# DoR: Dungeons on Rails

> **Built with help from AI.** Claude helped write the code, stories and guides. ChatGPT painted the pictures.

**Play your first fantasy roleplaying game tonight, with nobody at the table who has played before.** One person runs the story on a computer. Everybody else plays a hero on a tablet or phone, Android or Apple. DoR tells each of you what to do next.

## The goal: put the screens away

**DoR teaches the Game Master and the players to play without it.** The screens are there while you learn. You finish with paper, pencils, dice and each other.

1. **Learn on the screens.** The Game Master gets words to read out and short lessons. The players get tips on their turn, and DoR does the maths.
2. **Do more of it yourselves.** Roll real dice and add up your own rolls. The Game Master decides first, and then sees what DoR would do. Play ten minutes with every screen face down.
3. **Play on paper.** Print a story and leave every device in another room, the Game Master's too. One story, The Midnight Baker, is only for paper.

The **Party** tab shows how close your table is. [How to get there](docs/progress.md).

<img src="docs/pictures/dm.webp" alt="The Game Master screen in a fight. The map shows two heroes and four giant rats, the turn order runs along the top, and a panel says it is Fern’s turn.">

## Start in three steps

You need [Node.js](https://nodejs.org) 24.2 or later. The players install nothing.

1. Download this repository, open a terminal in its folder and run `npm start`.
2. Open <http://localhost:8770/gm> and choose a PIN.
3. Open the **Party** tab. Point each tablet or phone's camera at the QR code.

Now press the gold button in the **What next?** box. It is always the next thing to do.

Do you use Docker or Unraid? [Install it there](docs/server.md).

## Pick the page you need

| You want to | Read | Minutes |
| --- | --- | --- |
| Get everybody in and pick a story | [Start](docs/start.md) | 3 |
| Run your first evening | [Play a game](docs/play.md) | 4 |
| Look something up as the Game Master | [Game Master's handbook](docs/game-master.md) | Dip in |
| Look something up as a player | [Players' handbook](docs/players.md) | Dip in |
| Level up, and then play without screens | [Get better](docs/progress.md) | 3 |
| Make maps, stories or pictures | [Make your own](docs/make.md) | Dip in |
| Install, back up or update | [Look after the server](docs/server.md) | Dip in |

## What you get

- **Help for the Game Master.** Words to read out, one button for the next step, and a short lesson when something new comes up.
- **Help for each player.** Pick 8+, 11+, 14+ or Adult. It changes how much the screen explains, and never the hero.
- **Six stories to play**, with maps, monsters, treasure, traps and music, and a seventh that is only for paper.
- **Your dice or ours.** Roll real dice and type the number, or let the app roll.
- **Everything on paper.** DoR prints the whole story, the maps, the heroes, spell cards, fight sheets and the rules.

<p>
<img src="docs/pictures/pick-a-hero.webp" alt="A phone showing Pick a hero, with a picture and one line for each class." width="260">
<img src="docs/pictures/roll.webp" alt="A phone after a roll: a gold twenty-sided die, and the total, 11, from 9 plus 2." width="260">
<img src="docs/pictures/waiting.webp" alt="A phone while another player has their turn, asking what this player will do next." width="260">
</p>

## Good to know first

- **Keep it on your home network.** Only the Game Master screen has a PIN, and any device can play as any hero. See [SECURITY.md](SECURITY.md).
- It is 5E compatible, and uses the free 2024 rules.
- Did you get stuck? Please open an issue and say where.

[The roadmap](ROADMAP.md) shows what comes next.

## Licence

- **Code:** [MIT](LICENSE).
- **Adventures, pictures and guides:** [CC BY 4.0](licences/CC-BY-4.0.txt). Use, change and share them, and say they came from Dungeons on Rails.
- **Everything else in the box:** [who made what](licences/README.md).

## Credits

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at <https://www.dndbeyond.com/srd>. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at <https://creativecommons.org/licenses/by/4.0/legalcode>. DoR shortened and reformatted it. The data comes from [5e-bits/5e-database](https://github.com/5e-bits/5e-database), and the magic items from [Open5e](https://open5e.com).

ChatGPT painted the pictures in [art](art) from prompts written for DoR.

Icons made by Delapouite, Lorc, Kier Heyl, Cathelineau, Carl Olsen, Sparker, Caro Asercion, DarkZaitzev, Skoll, Sbed and Faithtoken, from <https://game-icons.net>, under the [Creative Commons Attribution 3.0 licence](https://creativecommons.org/licenses/by/3.0/), recoloured and combined into one file. Preact (MIT) and htm (Apache 2.0) run the screens. The typefaces are Alegreya, Bitter and Grenze Gotisch (SIL Open Font License).

DoR is not affiliated with Wizards of the Coast, Open5e, Kobold Press or EN Publishing, and none of them has approved it.
