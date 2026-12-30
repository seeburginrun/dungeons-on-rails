# Start DoR for the first time

Allow about 20 minutes before your first game. You need one computer or tablet for the Dungeon Master (DM), and one phone or tablet for each player, all on the same Wi-Fi.

The DM is the person who tells the story and plays the monsters. Everybody else plays one hero.

## 1. Run the server

Pick one way.

**On a Windows, Mac or Linux computer:**

1. Install [Node.js](https://nodejs.org) 24.2 or later.
2. Download this repository and open a terminal in its folder.
3. Run `npm start`.
4. Open <http://localhost:8770/dm>.

Leave the terminal open while you play. If Windows asks, allow Node.js on private networks.

**On an Unraid server:** follow [Put it on Unraid](../README.md#put-it-on-unraid), then open `http://SERVER_IP:8770/dm` with your server's address.

## 2. Set up the DM screen

1. Choose a PIN. Players cannot open your screen without it, so do this before you share the address.
2. DoR asks if you have run a game before. If you pick **No, teach me as I go**, each step comes with a short lesson.
3. Look for the **What next?** box at the top of the **Table** tab. It tells you what to do now, and has a button that does it.

## 3. Get the players in

1. Open the **Party** tab. It shows a QR code.
2. Point each phone or tablet's camera at the code, and press the link. If the page does not load, press **Try another** under the code.
3. Each player presses **Make a new hero**, picks a picture, types a name and picks their age: 8+, 11+, 14+ or Adult. The age sets how much help they get.

To put DoR on the home screen:

- **Android:** in Chrome, open the menu (three dots) and press **Add to Home screen**. DoR opens in the browser, with its bars.
- **iPhone or iPad:** in Safari, press **Share** > **Add to Home Screen**. DoR opens full screen.

## 4. Pick a story

1. On the DM screen, press **Pick an adventure** in the **What next?** box.
2. Under **How many players?**, press your number. DoR changes the fights to fit.
3. Add **The Rats of Barrel Inn**. It has one map and one short fight, and takes about an hour.

## Optional extras

- Put a spare tablet flat on the table and open `/table` on it. It shows the map to everybody.
- To try the DM screen alone first, open **Settings** and press **Practise on your own**. The app plays four heroes, and you run the story.
- Real dice work from the first roll. A player presses **I have real dice**, rolls on the table and types in the number.

## If something does not work

| What you see | Try this |
| --- | --- |
| A tablet or phone cannot open the page | Check it is on the same Wi-Fi, not a guest network. On Windows, allow Node.js through the firewall on private networks |
| The page says it cannot reach the game | Check the server is still running |
| You forgot the PIN | Stop the server, run `node server.js --reset-pin`, and start it again. On Unraid, edit the container and type a new one in **Dungeon Master PIN** |

Next: [play your first game](play.md).
