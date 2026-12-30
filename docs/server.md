# Look after the server

**Keep DoR on your home network.** It uses plain HTTP, and only the Game Master screen has a PIN. [More on security](../SECURITY.md).

- [Unraid](#unraid)
- [Docker](#docker)
- [Backups](#backups)
- [A forgotten PIN](#a-forgotten-pin)
- [Settings for the server](#settings-for-the-server)

## Unraid

1. Copy [dungeons-on-rails.xml](../deploy/dungeons-on-rails.xml) to `/boot/config/plugins/dockerMan/templates-user/my-dungeons-on-rails.xml` on the server.
2. Go to **Docker** > **Add Container** and pick **dungeons-on-rails** under **Template**.
3. Type a PIN in **Game Master PIN**, and press **Apply**.
4. Turn on **Autostart** for it in the Docker list.
5. Open `http://SERVER_IP:8770/gm`, with your server's address.

Unraid keeps the PIN as plain text, so pick one you use nowhere else.

Your game is in `/mnt/user/appdata/dungeons-on-rails`.

**To update,** press **Check for Updates** on the Docker page, then **apply update**, when nobody is playing.

## Docker

```
docker run -d --name dungeons-on-rails -p 8770:8770 -v dor-data:/data --restart unless-stopped ghcr.io/seeburginrun/dungeons-on-rails:latest
```

Then open `http://SERVER_IP:8770/gm` and choose a PIN.

## Backups

DoR backs up the whole game every hour while you play. To make one now, go back to one, or download one, open **Settings** > **Backups**. Going back first saves the game you are leaving.

**To move to another computer,** download a backup on the old one and open it on the new one. The download has your heroes' pictures inside.

**To keep everything,** copy the `data` folder. It also holds the adventures you made and the pictures you swapped.

What is where:

- The newest 20 hourly backups, and each one you made, are in `data/backups`. They never hold your PIN or the players' accounts.
- Accounts are in `data/accounts.db`, with one copy in `data/backups/accounts.db`. To go back to the copy, stop DoR and copy it over the first one.
- DoR writes each save fully before it replaces the last one, so a power cut costs you the last thing you did at most.
- If `state.json` is ever damaged, DoR stops and tells you which backup to use.

## A forgotten PIN

- **On a computer:** stop the server, run `node server.js --reset-pin`, and start it again.
- **On Unraid:** edit the container, type a new one in **Game Master PIN** and press **Apply**.

A new PIN signs every Game Master screen out.

## Settings for the server

| Variable | What it does |
| --- | --- |
| `PORT` | The port. The usual one is 8770 |
| `DOR_DATA` | The folder for saves |
| `DOR_PIN` | The Game Master's PIN, 4 characters or more. It replaces the saved one each time DoR starts |
| `OLLAMA_URL` | Where Ollama runs, for the [AI players](game-master.md#ai-players) |

## Work on the code

1. Run `npm run dev`. It restarts when you change something.
2. Run `npm test`.

Start reading at [game.js](../game.js), which holds the game and decides what players may see, and [public/rules.js](../public/rules.js), which holds the maths. `node scripts/build-srd.mjs` rebuilds the rules data. To make a new image, run the **image** workflow on GitHub.

If you use Claude Code, `/table-test` plays the game as a table of new people and looks for places where they get stuck. The steps are in [SKILL.md](../.claude/skills/table-test/SKILL.md).
