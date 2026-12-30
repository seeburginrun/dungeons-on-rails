# Security

## Report a problem

1. Open the **Security** tab of this repository on GitHub.
2. Press **Report a vulnerability**. Only the maintainers see it.
3. Say what you did, what happened, and which version you use (**Settings** > **About DoR**).

If that button is missing, open an issue that says "I have a security report" and nothing more. A maintainer will reply with a private way to send it.

DoR is a hobby project, so nobody can promise a date for a reply. Fixes go into the newest version only.

## Keep your table safe

- **Keep DoR on your home network.** Do not forward its port to the internet. It uses plain HTTP.
- **Pick a PIN you use nowhere else.** Unraid keeps it as plain text in the container's settings.
- **Know what the PIN protects:** the Game Master screen. Any device on your network can open the players' screens and play as any hero.

A player who plays as somebody else's hero is not a security problem. A player who can read the Game Master's notes, see hidden monsters or open the Game Master screen without the PIN is one, so please report it.
