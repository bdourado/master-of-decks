# 🤘 MASTER OF DECKS — Ultimate Album Clash

**Master of Decks** is a real-time online multiplayer card game inspired by the classic "Top Trumps" mechanics, focusing on the **50 greatest Heavy Metal albums of all time**. The game is designed for 2 to 5 players (friends online, bots or both) to battle for riff supremacy directly from their own devices (desktop or smartphone).

The application architecture utilizes **WebSockets** to ensure instant synchronization across all screens. When the current player chooses an attribute, all other connected browsers react in real-time.

---

## 🚀 Tech Stack

This project is structured as a **Monorepo**, split into two main sections:

* **Frontend (Client):**
    * [Vue 3](https://vuejs.org/) (Composition API using `<script setup>`)
    * [Tailwind CSS](https://tailwindcss.com/) (Responsive styling with a dark/metal aesthetic)
    * [Socket.io-Client](https://socket.io/docs/v4/client-api/) (WebSocket connection handler in the browser)
* **Backend (Server):**
    * [Node.js](https://nodejs.org/) + [Express](https://expressjs.com/)
    * [Socket.io](https://socket.io/) (Room management, active connection tracking, and game engine logic)

---

## 🎮 Game Rules & Mechanics

1.  **Fair Distribution:** Matches have **2 to 5 players**. The server shuffles the **50 iconic albums** (Fisher-Yates Algorithm) and deals them evenly. With 3 or 4 players, the 2 leftover cards open the Limbo, so all 50 cards are always in play.
2.  **Restricted Visibility:** Players can only see the card currently at the top of their deck.
3.  **Attribute Selection:** The active player chooses one of the 5 brutal attributes from their card. All other devices are locked out, waiting for the decision.
    * 📅 **Release Year** (*Special Rule:* The **LOWEST** value wins, giving old-school classics a heavy advantage).
    * ⚡ **Heaviness / Aggression** (Scale 1-100 / Highest wins).
    * 🧠 **Complexity / Technicality** (Scale 1-100 / Highest wins).
    * 🏆 **Influence Factor** (Scale 1-100 / Highest wins).
    * ⏳ **Total Duration** (In minutes / Highest wins).
4.  **The Card Limbo (Tiebreaker):** If there is a tie for the highest value, all cards played in that round are sent to the **Limbo** (a temporary neutral zone). The active player retains the right to choose the next attribute using their next card. Whoever wins the following round takes both the new cards and all cards accumulated in Limbo.
5.  **Victory Condition:** Any player who reaches 0 cards is eliminated (and moves into spectator mode). The match ends when a single metalhead captures all 50 cards in the game.
6.  **Round Limit:** The host picks 10, 20, 30, 50 or no limit (default 20). At the limit, whoever holds the most cards wins; a shared lead goes to extra rounds. Without a limit, only capturing every card ends the match.
7.  **Power Riff:** Once per match, arm it before choosing an attribute. If you win that round, you steal one extra card from each rival.
8.  **Sudden Death:** A third tie in a row, or a tie on everyone's last card, is settled by another random attribute.
9.  **Wildcards:** A few cards fight every attribute with the strength of their best one.
10. **Away players:** Each phase has a time limit. Running out of time 3 times in a row eliminates the player. Whoever loses connection plays on autopilot and has 90 seconds to come back.

---

## 🛠️ Running

```bash
npm install --prefix backend
npm install --prefix frontend
npm --prefix backend start
npm --prefix frontend run dev
```

To play with friends on the same network, run the frontend with `npm --prefix frontend run dev -- --host` and share the network address it prints.

To host it online, build the frontend (`npm --prefix frontend run build`) and start the backend: it serves the game and the WebSocket on the same port (`PORT`, default 3000). `VITE_SOCKET_URL` is read at build time and is only needed when the two live on different addresses, so make sure `frontend/.env` doesn't point to `localhost` when you build for production.

Run the rule tests with `npm --prefix backend test`.
