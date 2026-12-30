# Start DoR for the first time

**Do this now: run `npm start`, then open <http://localhost:8770/gm>.** Allow about 20 minutes for the whole page.

You need one computer for the Game Master (GM), and a phone or tablet for each player, all on the same Wi-Fi. The GM tells the story and plays the monsters. Everybody else plays one hero.

## 1. Run the server

1. Install [Node.js](https://nodejs.org) 24.2 or later.
2. Download this repository and open a terminal in its folder.
3. Run `npm start`. If Windows asks, allow Node.js on private networks.
4. Open <http://localhost:8770/gm>.

Leave the terminal open while you play.

On Docker or Unraid, [install it there](server.md) and open `http://SERVER_IP:8770/gm`.

## 2. Set up your screen

1. Choose a PIN. Players cannot open your screen without it.
2. DoR asks if you have run a game before. Pick **No, teach me as I go**.
3. Find the **What next?** box on the **Table** tab. It says what to do now, and its gold button does it.

**Done so far:** your screen works. Next, the players.

## 3. Get the players in

1. Open the **Party** tab.
2. Point each phone or tablet's camera at the QR code, and press the link. If the page does not load, press **Try another**.
3. Each player presses **Make a new hero**, picks a picture, types a name and picks their age. The age sets how much help they get.

## 4. Pick a story

1. Press **Pick an adventure** in the **What next?** box.
2. Under **How many players?**, press your number. DoR changes the fights to fit.
3. Add **The Rats of Barrel Inn**. It has one map and one short fight, and takes about an hour.

**You are ready.** Next: [play your first game](play.md).

## If something does not work

| What you see | Try this |
| --- | --- |
| A tablet or phone cannot open the page | Check it is on the same Wi-Fi, not a guest network. On Windows, allow Node.js through the firewall on private networks |
| The page says it cannot reach the game | Check the server is still running |
| You forgot the PIN | [Set a new one](server.md#a-forgotten-pin) |

## Extras for later

- **An icon on the home screen.** On Android, open Chrome's menu and press **Add to Home screen**. On an iPhone or iPad, press **Share** > **Add to Home Screen** in Safari.
- **A map for the middle of the table.** Open `/table` on a spare tablet. [How it works](players.md#the-map-on-the-table).
- **A rehearsal.** Open **Settings** and press **Practise on your own**. The app plays four heroes, and you run the story.
