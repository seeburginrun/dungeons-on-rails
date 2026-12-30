---
name: table-test
description: Playtest Dungeons on Rails as a whole table of new people (a Game Master, one to five players and the shared map), using only pictures of the screens. Use it after a change to what people see or do, before a release, or when asked to playtest, blind test, or check whether a new family could play. For rules and saved data, run the tests in test/ instead.
---

# Table test

The tests in `test/` show that the rules work. This shows whether a family who has never played could sit down and get on with it.

A tester plays every seat at once and sees only pictures of the screens. The one who built a screen cannot judge it, because they know where everything is.

**This never replaces real people.** It cannot tell you if anybody laughed, how long an evening takes, or what a real iPad does. Say so in every report.

## What you need

- Node, and Edge or Chrome. Set `BROWSER` if the script cannot find one.
- A tester who has not seen the code. That is a separate agent, and it uses a lot of the person's plan. **Ask before you start one**, unless they asked for a blind test. If they say no, play it yourself and call the report "not blind".

## 1. Set the table

Run this in the background, with the number of players:

```sh
node .claude/skills/table-test/screens.mjs start 3
```

It starts a fresh game in a temporary folder, so the family's own game is safe. Do not point it at `data/`. To keep working on the code while the test runs, copy the project somewhere else first, and set `DOR_SERVER` to the `file:///` address of that copy's `server.js`.

| Screen | Stands for |
| --- | --- |
| `dm` | A laptop, 1280 × 800 |
| `table` | A tablet lying on the table |
| `p1`, `p3`, `p5` | iPads, held sideways, upright, and a newer one |
| `p2`, `p4` | Phones, one of them small |

Three players show most problems. Use five to test waiting. To test a Game Master on a tablet, change the size of `dm` in `SCREENS`.

Before you hand over, take one `look` at every screen, open **Adventures** on `dm` to see that the stories are listed, and run `errors`. Then start the table again, so the tester gets a fresh one. Run `errors` once more after the first few minutes of play. The first blind test lost its whole story part to a fault nobody looked for.

## 2. Pick the people

Choose one Game Master and one person for each player. They are all new to roleplaying games. Give each an age, a mood and one habit that causes trouble. Pick new people every time. Good habits to choose from:

- reads every word, or reads nothing longer than a sentence
- presses everything, or is afraid to press the wrong thing
- wants to fight, or wants to talk to the monsters
- ends other people's turns, or takes ages over their own
- has never used a tablet, or has real dice and wants to use them

Include somebody aged about 8 and somebody over 65. They find different problems.

## 3. Brief the tester

Start one new agent, not a fork: a fork remembers the code. Give it the people, the full path to `screens.mjs`, the commands at the top of that file, the journey below and these rules:

- Judge only from the pictures. No source code, notes, git history or web pages, and no calls to the app's address.
- Do what that person would do. Knowing the game from somewhere else does not count.
- Write notes during play, in each person's own voice, with the picture's file name.
- Keep what you saw apart from what you guess they felt.
- Look twice before you call something broken. The computer may be busy.
- Stop after about 150 looks, or when the story ends. A finished report matters more than a finished story.

Tell it nothing about what changed or what you are worried about.

### The journey

Score each step: **0** smooth, **1** a short pause, **2** puzzled but worked it out, **3** stuck and guessing, **4** would put it down.

1. **Five seconds.** On the first screen of each kind: what is this, who am I, what do I press?
2. **Setting up.** The Game Master picks a story. Every player makes a hero, each in a different way. Everybody gets onto a map.
3. **The first scene.** At each new screen, take three seconds: can this person tell what to do next?
4. **A whole fight.** Whose turn is it? What does somebody do while they wait? What happens to a hero who falls?
5. **Leaving and coming back.** Refresh the Game Master and one player halfway. Then look at every tab of one player.
6. **The story goes on,** as far as they get.
7. **The numbers.** Run `errors`, then `speed table` and `speed p1`. Headless speeds are slower than a real tablet, so compare them with the last report.

### What to look for

- Two screens that disagree, or nobody knowing whose turn it is.
- Text cut off, on top of other text, too small or too pale. Anything that covers a button, a face or the map.
- Words that an 8-year-old or a grandparent would not know, and walls of text.
- A button that seems to do nothing, and a message that goes before anyone can read it.
- **The Game Master learns too.** Did the screen say why, as well as what?
- **Could they do it on paper afterwards?** If a hero sheet, a turn or a roll makes no sense without the app, write that down.

### The levels

| Level | Meaning |
| --- | --- |
| P0 | They cannot go on: a crash, a dead end, a lost game |
| P1 | They could go on, and most families would not |
| P2 | Puzzled, a wrong press or a detour |
| P3 | A word, a gap, a picture |

## 4. Check what it found

The tester can be wrong. For every P0 and P1, do this before you change anything:

1. Open the picture, and see it yourself.
2. Make it happen again with `screens.mjs` or a test.
3. Decide if it is a fault, something we chose but never explained, or a slip by the tester. Something we never explained still counts as a problem.

Fix the cause. Add a test in `test/` when it is about rules or steps. When it is about looks, take the same picture again.

## 5. Write it down

Add a dated part to `PLAYTESTS.md`: who played, how far they got, whether each would play again (0 to 10) and the moment that decided it, what worked, what went wrong, and what the test could not show. Say near the top that the people were invented. Put what is left into `ROADMAP.md`, sorted into "must fix", "should fix" and "later". Never write "fixed" about something nobody has checked again.

Then tidy up with `node .claude/skills/table-test/screens.mjs stop`. Tell the person the worst thing first, and ask before you build a long list of fixes.

---

The idea of a blind first play, and of scoring how stuck people get, came from the `game-qa` skill in [novel-to-game](https://github.com/zenstory-ai/novel-to-game) (MIT). The words and the script here are DoR's own.
