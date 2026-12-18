# 🤘 Master of Decks

**A real-time multiplayer card game about 50 legendary heavy metal albums.** It plays like Top Trumps: pick your card's strongest attribute, beat everyone else's card and take them all.

Play with 2 to 5 players: friends online, bots, or both. It runs in the browser on desktop and phones.

![Home screen](docs/home.jpg)

| Your turn | The duel |
| --- | --- |
| ![Choosing an attribute](docs/turn.jpg) | ![Cards revealed side by side](docs/duel.jpg) |

## Features

- **Online rooms:** create a room and share the link or the 6-character code.
- **Quick play:** start right away against 1 to 4 bots.
- **Match length:** 10, 20, 30 or 50 rounds, or no limit.
- **Reconnection:** refresh the page or lose your connection and come back to the same seat.
- **Spectator bets:** eliminated players can bet on who wins each round.
- **Emoji reactions** during the match.

## Getting started

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```bash
git clone https://github.com/bdourado/master-of-decks.git
cd master-of-decks
npm install --prefix backend
npm install --prefix frontend
```

Then start the server and the client in **two terminals**, both from the project root:

```bash
# Terminal 1: game server, port 3000
npm --prefix backend start
```

```bash
# Terminal 2: web client, port 5173
npm --prefix frontend run dev
```

Open <http://localhost:5173>.

> **`EADDRINUSE` error?** The server is already running in another terminal. Stop it with `Ctrl+C` first.

### Play on your local network

Start the client with `--host`:

```bash
npm --prefix frontend run dev -- --host
```

Open the "Network" address it prints, create a room and share the link. Ports 3000 and 5173 must be reachable on your machine.

## How to play

1. The 50 cards are shuffled and dealt evenly. You only see your top card.
2. The active player picks one attribute from their card.
3. Everyone reveals. The best value wins all the cards played, and the winner picks next.
4. Run out of cards and you're out, but you can stay and watch.

| Attribute | Wins |
| --- | --- |
| Release year | **Oldest** |
| Heaviness | Highest |
| Complexity | Highest |
| Influence | Highest |
| Length (minutes) | Highest |

**Winning:** capture every card, or hold the most cards when the round limit is reached. If the lead is shared at the limit, extra rounds are played until someone is ahead. The default limit is 20 rounds.

### Special rules

- **Limbo:** when the best value is tied, all cards played go to the Limbo, and the next round's winner takes them too. With 3 or 4 players, the 2 cards left over from the deal start there.
- **Sudden death:** a third tie in a row, or a tie when everyone is on their last card, is settled by another random attribute.
- **Power Riff:** once per match, arm it before choosing an attribute. If you win the round, you steal one extra card from each rival.
- **Wildcards:** these cards fight every attribute with the strength of their best one.
- **Time limits:** you have 30 seconds to choose and 15 to reveal. Running out of time 3 times in a row eliminates you.
- **Lost connection:** your hand plays on autopilot, and you have 90 seconds to come back.

## Deploying

The backend can serve the built client, so a single Node.js process hosts the whole game:

```bash
npm --prefix frontend run build
npm --prefix backend start
```

| Variable | Used by | Purpose |
| --- | --- | --- |
| `PORT` | Backend | Port to listen on. Default: `3000`. |
| `VITE_SOCKET_URL` | Frontend, at build time | Server address. Only needed when the client and server are hosted at different addresses. |

If you have a `frontend/.env` pointing to `localhost`, remove that line before building for production.

Rooms are kept in memory: restarting the server ends all matches, and the game must run as a single instance.

## Development

```text
backend/
  server.js           HTTP server and socket events
  gameEngine.js       Rooms, rules, bots and reconnection
  gameEngine.test.js  Rule tests
  schemas.js          Validation of client messages
  deck.js             The 50 albums
frontend/src/
  components/         Screens and cards
  composables/        Socket, session and turn timer
shared/constants.js   Player limits, round options and timings
```

Run the rule tests:

```bash
npm --prefix backend test
```

Restart the server automatically when its code changes:

```bash
npm --prefix backend run dev
```

**Built with** [Vue 3](https://vuejs.org/), [Vite](https://vite.dev/) and [Tailwind CSS](https://tailwindcss.com/) on the client, and [Node.js](https://nodejs.org/), [Express](https://expressjs.com/), [Socket.IO](https://socket.io/) and [Zod](https://zod.dev/) on the server.

## License

The code is under the [MIT License](LICENSE), © 2026 Bruno Moura Dourado. Album covers are loaded from external sites and belong to their respective owners.
