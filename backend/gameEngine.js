import { randomUUID } from 'crypto';
import { deck as rawDeck } from './deck.js';
import {
  VALID_ATTRIBUTES,
  TURN_LIMITS,
  MIN_PLAYERS,
  MAX_PLAYERS,
  DEFAULT_ROUND_LIMIT,
  MAX_LIMBO_CHAIN,
  RECONNECT_GRACE_MS,
  LOBBY_GRACE_MS,
  MAX_AFK_STRIKES,
  BOT_THINK_MS,
  REVEAL_SUSPENSE_MS,
  SPECTATOR_SUSPENSE_MS,
  REACTION_COOLDOWN_MS,
  DECK_ATTR_RANGES
} from '../shared/constants.js';

// Rescale influence (80-100 → 60-100) for better differentiation
export const deck = rawDeck.map((card) => ({
  ...card,
  attributes: {
    ...card.attributes,
    influence: Math.round(60 + ((card.attributes.influence - 80) / 20) * 40)
  }
}));

const BOT_NAMES = [
  'Ozzy Bot',
  'Dio Bot',
  'Lemmy Bot',
  'Bruce Bot',
  'Hetfield Bot',
  'Halford Bot',
  'Mustaine Bot',
  'Anselmo Bot'
];

export const rooms = {};
// socket id → { roomId, playerId }
const sessions = {};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function generateRoomId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result;
  do {
    result = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  } while (rooms[result]);
  return result;
}

export function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function sanitizeNickname(name, fallback) {
  return (name || '').trim().substring(0, 15) || fallback;
}

/**
 * `id` is stable for the whole match. The socket id changes on every
 * reconnection, so it is kept apart and never used to identify a player.
 */
function createPlayer({ name, socketId = null, isHost = false, isBot = false }) {
  return {
    id: `${isBot ? 'bot' : 'p'}_${randomUUID().slice(0, 8)}`,
    socketId,
    playerToken: randomUUID(),
    name,
    isHost,
    isBot,
    isReady: isBot,
    cards: [],
    disconnectedAt: null,
    reconnectTimeout: null,
    afkStrikes: 0,
    powerRiffUsed: false,
    spectatorScore: 0,
    lastReactionAt: 0
  };
}

export function findBySocket(socketId) {
  const session = sessions[socketId];
  const room = session && rooms[session.roomId];
  const player = room?.players.find((p) => p.id === session.playerId);
  return player ? { room, player } : { room: null, player: null };
}

const alivePlayers = (room) => room.players.filter((p) => p.cards.length > 0);
const isAway = (p) => !!p.disconnectedAt;
// Bots and disconnected players are driven by the server.
const isAutomatic = (p) => p.isBot || isAway(p);
const findActive = (room) => room.players.find((p) => p.id === room.activePlayerId);

function clearPhaseTimer(room) {
  clearTimeout(room.phaseTimer);
  room.phaseTimer = null;
  room.turnDeadline = null;
}

/** Only one phase timer exists per room. `visible` controls whether clients see a countdown. */
function setPhaseTimer(room, ms, callback, visible = false) {
  clearPhaseTimer(room);
  room.turnDeadline = visible ? Date.now() + ms : null;
  room.phaseTimer = setTimeout(() => {
    if (rooms[room.id] !== room || room.status !== 'playing') return;
    callback();
  }, ms);
}

function clearReconnectTimeout(player) {
  clearTimeout(player.reconnectTimeout);
  player.reconnectTimeout = null;
}

function deleteRoom(room) {
  clearPhaseTimer(room);
  room.players.forEach(clearReconnectTimeout);
  for (const [socketId, session] of Object.entries(sessions)) {
    if (session.roomId === room.id) delete sessions[socketId];
  }
  delete rooms[room.id];
}

/* ------------------------------------------------------------------ */
/* Card values                                                         */
/* ------------------------------------------------------------------ */

export function getAttributePercentile(attribute, value) {
  const { min, max } = DECK_ATTR_RANGES[attribute];
  const ratio = (value - min) / (max - min);
  return Math.round((attribute === 'year' ? 1 - ratio : ratio) * 100);
}

function getBestAttributeForCard(card) {
  return VALID_ATTRIBUTES.reduce((best, attr) =>
    getAttributePercentile(attr, card.attributes[attr]) >
    getAttributePercentile(best, card.attributes[best])
      ? attr
      : best
  );
}

/**
 * Wildcard ("eddie") cards fight every attribute with the strength of their
 * best one, converted to the scale of the attribute in play (so a year is
 * still a year, not "42.1").
 */
export function getEffectiveAttributeValue(card, attribute) {
  const own = card.attributes[attribute];
  if (card.special !== 'eddie') return own;

  const best = getBestAttributeForCard(card);
  if (best === attribute) return own;

  const strength = getAttributePercentile(best, card.attributes[best]) / 100;
  const { min, max } = DECK_ATTR_RANGES[attribute];
  if (attribute === 'year') return Math.min(own, Math.round(max - strength * (max - min)));
  const value = min + strength * (max - min);
  return Math.max(own, attribute === 'duration' ? Math.round(value * 10) / 10 : Math.round(value));
}

/* ------------------------------------------------------------------ */
/* Client state                                                        */
/* ------------------------------------------------------------------ */

export function getSanitizedRoomState(room, viewer) {
  return {
    id: room.id,
    selfId: viewer.id,
    status: room.status,
    roundNumber: room.roundNumber,
    maxRounds: room.maxRounds,
    limboCount: room.limbo.length,
    limboChain: room.limboChain,
    activePlayerId: room.activePlayerId,
    selectedAttribute: room.selectedAttribute,
    roundStatus: room.roundStatus,
    // A duration instead of a timestamp: client clocks can't be trusted.
    turnRemainingMs: room.turnDeadline ? Math.max(0, room.turnDeadline - Date.now()) : null,
    turnLimitMs: room.turnDeadline ? TURN_LIMITS[room.roundStatus] : null,
    powerRiffBy: room.powerRiffBy,
    myGuess: room.spectatorGuesses[viewer.id] ?? null,
    roundResults: room.roundResults,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      isReady: p.isReady,
      isBot: p.isBot,
      cardCount: p.cards.length,
      isEliminated: room.status !== 'lobby' && p.cards.length === 0,
      isDisconnected: isAway(p),
      powerRiffAvailable: !p.powerRiffUsed && p.cards.length > 0,
      spectatorScore: p.spectatorScore,
      // After a round is resolved cards[0] is already the NEXT card: keep it hidden.
      topCard:
        p.id === viewer.id && p.cards.length > 0 && room.roundStatus !== 'resolved'
          ? {
              ...p.cards[0],
              attributePercentiles: Object.fromEntries(
                VALID_ATTRIBUTES.map((attr) => [
                  attr,
                  getAttributePercentile(attr, p.cards[0].attributes[attr])
                ])
              )
            }
          : null
    }))
  };
}

function broadcast(io, room) {
  room.players.forEach((p) => {
    if (p.isBot || isAway(p)) return;
    io.to(p.socketId).emit('roomUpdated', getSanitizedRoomState(room, p));
  });
}

/* ------------------------------------------------------------------ */
/* Lobby                                                               */
/* ------------------------------------------------------------------ */

function attach(io, socket, room, player) {
  sessions[socket.id] = { roomId: room.id, playerId: player.id };
  socket.join(room.id);
  socket.emit('sessionInfo', { roomId: room.id, playerToken: player.playerToken });
}

function pushBot(room) {
  const free = BOT_NAMES.filter((name) => !room.players.some((p) => p.name === name));
  const name = shuffle(free)[0] ?? `Roadie Bot ${room.players.length}`;
  room.players.push(createPlayer({ name, isBot: true }));
}

export function createRoom(io, socket, { name, bots = 0, maxRounds = DEFAULT_ROUND_LIMIT }) {
  leaveRoom(io, socket);

  const player = createPlayer({
    name: sanitizeNickname(name, 'Metalhead'),
    socketId: socket.id,
    isHost: true
  });
  const room = {
    id: generateRoomId(),
    status: 'lobby',
    players: [player],
    limbo: [],
    limboChain: 0,
    roundNumber: 0,
    maxRounds,
    activePlayerId: null,
    selectedAttribute: null,
    roundStatus: 'choosing',
    roundResults: null,
    turnDeadline: null,
    phaseTimer: null,
    spectatorGuesses: {},
    powerRiffBy: null
  };
  rooms[room.id] = room;
  attach(io, socket, room, player);

  for (let i = 0; i < bots; i++) pushBot(room);
  if (bots > 0) return startGame(io, socket);
  broadcast(io, room);
}

export function joinRoom(io, socket, { roomId, name }) {
  const room = rooms[roomId.toUpperCase()];
  if (!room) return { error: 'Room not found!' };
  if (findBySocket(socket.id).room === room) return;
  if (room.status !== 'lobby') return { error: 'The game has already started!' };
  if (room.players.length >= MAX_PLAYERS) {
    return { error: `Room is full! (Maximum ${MAX_PLAYERS} players)` };
  }

  leaveRoom(io, socket);
  const player = createPlayer({ name: sanitizeNickname(name, 'Headbanger'), socketId: socket.id });
  room.players.push(player);
  attach(io, socket, room, player);
  broadcast(io, room);
}

export function addBot(io, socket) {
  const { room, player } = findBySocket(socket.id);
  if (!player?.isHost || room.status !== 'lobby') {
    return { error: 'Only the host can add bots in the lobby.' };
  }
  if (room.players.length >= MAX_PLAYERS) {
    return { error: `Room is full! (Maximum ${MAX_PLAYERS} players)` };
  }
  pushBot(room);
  broadcast(io, room);
}

export function removeBot(io, socket, { playerId }) {
  const { room, player } = findBySocket(socket.id);
  if (!player?.isHost || room.status !== 'lobby') return;
  const target = room.players.find((p) => p.id === playerId);
  if (!target) return;
  if (!target.isBot) return { error: 'Only bots can be removed.' };
  room.players = room.players.filter((p) => p !== target);
  broadcast(io, room);
}

export function setMaxRounds(io, socket, { maxRounds }) {
  const { room, player } = findBySocket(socket.id);
  if (!player?.isHost || room.status !== 'lobby') {
    return { error: 'Only the host can change the round limit in the lobby.' };
  }
  room.maxRounds = maxRounds;
  broadcast(io, room);
}

export function backToLobby(io, socket) {
  const { room, player } = findBySocket(socket.id);
  if (!room || room.status !== 'finished') return;
  if (!player.isHost) return { error: 'Only the host can reopen the lobby.' };

  room.status = 'lobby';
  room.roundStatus = 'choosing';
  room.roundResults = null;
  room.selectedAttribute = null;
  room.activePlayerId = null;
  room.limbo = [];
  room.players.forEach((p) => {
    p.cards = [];
    p.isReady = p.isBot;
  });
  broadcast(io, room);
}

/* ------------------------------------------------------------------ */
/* Match flow: choosing → revealing → resolved → choosing …            */
/* ------------------------------------------------------------------ */

export function startGame(io, socket) {
  const { room, player } = findBySocket(socket.id);
  if (!player?.isHost) return { error: 'Only the host can start the game!' };
  if (room.status !== 'lobby') return { error: 'The game has already started!' };

  const present = room.players.filter((p) => !isAway(p));
  if (present.length < MIN_PLAYERS) {
    return { error: `At least ${MIN_PLAYERS} players are required to start!` };
  }
  room.players.filter(isAway).forEach(clearReconnectTimeout);
  room.players = present;

  const shuffled = shuffle(deck);
  const perPlayer = Math.floor(shuffled.length / present.length);
  present.forEach((p, i) => {
    p.cards = shuffled.slice(i * perPlayer, (i + 1) * perPlayer);
    p.afkStrikes = 0;
    p.powerRiffUsed = false;
    p.spectatorScore = 0;
  });

  // Leftover cards open the Limbo, so the 50 cards are always in play.
  room.limbo = shuffled.slice(perPlayer * present.length);
  room.status = 'playing';
  room.roundNumber = 0;
  room.limboChain = 0;
  room.activePlayerId = present[Math.floor(Math.random() * present.length)].id;
  startRound(io, room);
}

function startRound(io, room) {
  room.roundNumber += 1;
  room.roundStatus = 'choosing';
  room.selectedAttribute = null;
  room.roundResults = null;
  room.powerRiffBy = null;
  room.spectatorGuesses = {};
  room.players.forEach((p) => {
    p.isReady = false;
  });
  waitForChoice(room, io);
  broadcast(io, room);
}

function waitForChoice(room, io) {
  const active = findActive(room);
  const autoChoose = () => applySelection(io, room, getBestAttributeForCard(active.cards[0]));

  if (isAutomatic(active)) {
    setPhaseTimer(room, BOT_THINK_MS, autoChoose);
    return;
  }
  setPhaseTimer(
    room,
    TURN_LIMITS.choosing,
    () => {
      if (addAfkStrike(room, active)) afterPlayerGone(io, room, active.id);
      else autoChoose();
    },
    true
  );
}

/** Returns true when the player ran out of strikes and lost the cards. */
function addAfkStrike(room, player) {
  player.afkStrikes += 1;
  if (player.afkStrikes < MAX_AFK_STRIKES) return false;
  room.limbo.push(...player.cards);
  player.cards = [];
  return true;
}

export function selectAttribute(io, socket, { attribute, usePowerRiff }) {
  const { room, player } = findBySocket(socket.id);
  if (!room || room.status !== 'playing' || room.roundStatus !== 'choosing') return;
  if (room.activePlayerId !== player.id) {
    return { error: "It's not your turn to choose the attribute!" };
  }
  if (usePowerRiff) {
    if (player.powerRiffUsed) return { error: 'Power Riff already used!' };
    player.powerRiffUsed = true;
    room.powerRiffBy = player.id;
  }
  player.afkStrikes = 0;
  applySelection(io, room, attribute);
}

function applySelection(io, room, attribute) {
  room.selectedAttribute = attribute;
  room.roundStatus = 'revealing';
  room.players.forEach((p) => {
    // Whoever picked the attribute has nothing left to decide.
    p.isReady = isAutomatic(p) || p.cards.length === 0 || p.id === room.activePlayerId;
  });
  waitForReveals(io, room);
  broadcast(io, room);
}

function waitForReveals(io, room) {
  if (alivePlayers(room).every((p) => p.isReady)) {
    const hasAudience = room.players.some((p) => !isAutomatic(p) && p.cards.length === 0);
    setPhaseTimer(room, hasAudience ? SPECTATOR_SUSPENSE_MS : REVEAL_SUSPENSE_MS, () =>
      resolveRound(io, room)
    );
    return;
  }
  setPhaseTimer(
    room,
    TURN_LIMITS.revealing,
    () => {
      alivePlayers(room)
        .filter((p) => !p.isReady)
        .forEach((p) => {
          p.isReady = true;
          addAfkStrike(room, p);
        });
      if (!finishIfLastStanding(io, room)) resolveRound(io, room);
    },
    true
  );
}

export function revealCard(io, socket) {
  const { room, player } = findBySocket(socket.id);
  if (!room || room.status !== 'playing' || room.roundStatus !== 'revealing') return;
  if (player.cards.length === 0 || player.isReady) return;

  player.isReady = true;
  player.afkStrikes = 0;
  if (alivePlayers(room).every((p) => p.isReady)) waitForReveals(io, room);
  broadcast(io, room);
}

function compareCards(contenders, attribute) {
  const values = contenders.map((p) => getEffectiveAttributeValue(p.cards[0], attribute));
  const bestValue = attribute === 'year' ? Math.min(...values) : Math.max(...values);
  return { values, bestValue, leaders: contenders.filter((_, i) => values[i] === bestValue) };
}

export function resolveRound(io, room) {
  clearPhaseTimer(room);

  const contenders = alivePlayers(room);
  let attribute = room.selectedAttribute;
  let outcome = compareCards(contenders, attribute);
  let suddenDeath = false;

  // Too many ties in a row, or a tie that would leave nobody with cards:
  // other attributes break it, in random order.
  const mustBreakTie =
    room.limboChain >= MAX_LIMBO_CHAIN - 1 || contenders.every((p) => p.cards.length === 1);
  if (outcome.leaders.length > 1 && mustBreakTie) {
    suddenDeath = true;
    for (const candidate of shuffle(VALID_ATTRIBUTES.filter((a) => a !== attribute))) {
      const retry = compareCards(contenders, candidate);
      if (retry.leaders.length === 1) {
        attribute = candidate;
        outcome = retry;
        break;
      }
    }
    // Identical cards on every attribute: settle it by luck.
    if (outcome.leaders.length > 1) outcome.leaders = [shuffle(outcome.leaders)[0]];
    room.selectedAttribute = attribute;
  }

  const isTie = outcome.leaders.length > 1;
  const winner = isTie ? null : outcome.leaders[0];
  const cardsReveal = {};
  contenders.forEach((p, i) => {
    cardsReveal[p.id] = { playerName: p.name, card: p.cards[0], value: outcome.values[i] };
  });

  const played = contenders.map((p) => p.cards.shift());
  let wonCount = 0;
  let stolenCount = 0;

  if (isTie) {
    room.limbo.push(...played);
    room.limboChain += 1;
  } else {
    const prize = [...played, ...room.limbo];
    if (room.powerRiffBy === winner.id) {
      contenders.forEach((p) => {
        if (p !== winner && p.cards.length > 0) {
          prize.push(p.cards.shift());
          stolenCount += 1;
        }
      });
    }
    wonCount = prize.length;
    // Shuffled so that a match can't fall into an endless loop of the same duels.
    winner.cards.push(...shuffle(prize));
    room.limbo = [];
    room.limboChain = 0;
    room.activePlayerId = winner.id;
  }

  room.roundStatus = 'resolved';
  room.roundResults = {
    winnerId: winner?.id ?? null,
    winnerName: winner?.name ?? null,
    isTie,
    attribute,
    bestValue: outcome.bestValue,
    cardsReveal,
    wonCount,
    stolenCount,
    suddenDeath,
    spectatorResults: scoreSpectatorGuesses(room, winner?.id),
    gameOver: false
  };

  if (finishIfLastStanding(io, room) || finishIfOutOfRounds(io, room)) return;
  ensureActivePlayer(room);

  room.players.forEach((p) => {
    p.isReady = isAutomatic(p) || p.cards.length === 0;
  });
  setPhaseTimer(room, TURN_LIMITS.resolved, () => startRound(io, room), true);
  broadcast(io, room);
}

/** Everyone still in the fight must agree to skip the results countdown. */
export function nextRound(io, socket) {
  const { room, player } = findBySocket(socket.id);
  if (!room || room.status !== 'playing' || room.roundStatus !== 'resolved') return;

  const humans = alivePlayers(room).filter((p) => !isAutomatic(p));
  if (humans.length > 0 && !humans.includes(player)) return;

  player.isReady = true;
  if (humans.every((p) => p.isReady)) startRound(io, room);
  else broadcast(io, room);
}

/** If the active player has no cards (or left), the turn goes to someone who does. */
function ensureActivePlayer(room) {
  const active = findActive(room);
  if (active?.cards.length > 0) return;
  const start = active ? room.players.indexOf(active) : 0;
  const inOrder = [...room.players.slice(start), ...room.players.slice(0, start)];
  room.activePlayerId = inOrder.find((p) => p.cards.length > 0)?.id ?? null;
}

function finishIfLastStanding(io, room) {
  const alive = alivePlayers(room);
  if (alive.length > 1) return false;
  finishGame(io, room, alive[0] ?? null);
  return true;
}

/** At the limit, most cards wins. A shared lead means extra rounds until someone is ahead. */
function finishIfOutOfRounds(io, room) {
  if (room.maxRounds === null || room.roundNumber < room.maxRounds) return false;
  const most = Math.max(...room.players.map((p) => p.cards.length));
  const leaders = room.players.filter((p) => p.cards.length === most);
  if (leaders.length > 1) return false;
  finishGame(io, room, leaders[0], true);
  return true;
}

function finishGame(io, room, winner, byRoundLimit = false) {
  clearPhaseTimer(room);
  // Keep the last duel on screen when the match ended by a duel.
  const lastDuel = room.roundStatus === 'resolved' ? room.roundResults : null;
  room.status = 'finished';
  room.roundStatus = 'resolved';
  room.roundResults = {
    winnerId: winner?.id ?? null,
    winnerName: winner?.name ?? null,
    isTie: false,
    attribute: room.selectedAttribute,
    cardsReveal: {},
    wonCount: 0,
    stolenCount: 0,
    suddenDeath: false,
    spectatorResults: [],
    ...lastDuel,
    gameOver: true,
    byRoundLimit,
    gameWinner: winner?.name ?? null,
    gameWinnerId: winner?.id ?? null
  };
  broadcast(io, room);
}

/** A player lost all cards outside a duel (left the room or went AFK). */
function afterPlayerGone(io, room, goneId) {
  if (finishIfLastStanding(io, room)) return;

  const wasActive = room.activePlayerId === goneId;
  ensureActivePlayer(room);

  if (room.roundStatus === 'choosing') {
    if (wasActive) waitForChoice(room, io);
  } else if (room.roundStatus === 'revealing') {
    if (alivePlayers(room).every((p) => p.isReady)) waitForReveals(io, room);
  } else if (alivePlayers(room).every((p) => p.isReady) && alivePlayers(room).some((p) => !isAutomatic(p))) {
    return startRound(io, room);
  }
  broadcast(io, room);
}

/* ------------------------------------------------------------------ */
/* Spectators and reactions                                            */
/* ------------------------------------------------------------------ */

function scoreSpectatorGuesses(room, winnerId) {
  const guesses = Object.entries(room.spectatorGuesses);
  room.spectatorGuesses = {};
  if (!winnerId) return [];

  return guesses.flatMap(([playerId, guessId]) => {
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return [];
    const correct = guessId === winnerId;
    if (correct) player.spectatorScore += 1;
    return [{ playerId, playerName: player.name, correct, score: player.spectatorScore }];
  });
}

export function spectatorGuess(io, socket, { predictedWinnerId }) {
  const { room, player } = findBySocket(socket.id);
  if (!room) return;
  const valid =
    room.status === 'playing' &&
    room.roundStatus === 'revealing' &&
    player.cards.length === 0 &&
    alivePlayers(room).some((p) => p.id === predictedWinnerId);
  if (!valid) return { error: 'Cannot place guess right now.' };
  room.spectatorGuesses[player.id] = predictedWinnerId;
  broadcast(io, room);
}

export function sendReaction(io, socket, { emoji }) {
  const { room, player } = findBySocket(socket.id);
  if (!room || Date.now() - player.lastReactionAt < REACTION_COOLDOWN_MS) return;
  player.lastReactionAt = Date.now();
  io.to(room.id).emit('reactionReceived', { playerId: player.id, playerName: player.name, emoji });
}

/* ------------------------------------------------------------------ */
/* Leaving, disconnecting and coming back                              */
/* ------------------------------------------------------------------ */

function removePlayer(io, room, player) {
  clearReconnectTimeout(player);
  delete sessions[player.socketId];

  // Nobody but bots left: the show is over.
  if (!room.players.some((p) => p !== player && !p.isBot)) return deleteRoom(room);

  if (player.isHost) {
    const humans = room.players.filter((p) => p !== player && !p.isBot);
    (humans.find((p) => !isAway(p)) ?? humans[0]).isHost = true;
    player.isHost = false;
  }

  if (room.status === 'playing') {
    const wasAlive = player.cards.length > 0;
    room.limbo.push(...player.cards);
    player.cards = [];
    // Pass the turn while the player still has a seat, then free the seat.
    const wasActive = room.activePlayerId === player.id;
    ensureActivePlayer(room);
    room.players = room.players.filter((p) => p !== player);
    if (wasAlive) {
      return afterPlayerGone(io, room, wasActive ? room.activePlayerId : player.id);
    }
  } else {
    room.players = room.players.filter((p) => p !== player);
  }
  broadcast(io, room);
}

export function leaveRoom(io, socket) {
  const { room, player } = findBySocket(socket.id);
  if (!room) return;
  socket.leave(room.id);
  removePlayer(io, room, player);
}

export function handleDisconnect(io, socket) {
  const { room, player } = findBySocket(socket.id);
  delete sessions[socket.id];
  if (!room) return;

  player.disconnectedAt = Date.now();
  clearReconnectTimeout(player);
  player.reconnectTimeout = setTimeout(
    () => {
      if (rooms[room.id] === room && room.players.includes(player)) removePlayer(io, room, player);
    },
    room.status === 'playing' ? RECONNECT_GRACE_MS : LOBBY_GRACE_MS
  );

  // While away, the player goes on autopilot so nobody gets stuck waiting.
  if (room.status === 'playing' && player.cards.length > 0) {
    if (room.roundStatus === 'choosing') {
      if (room.activePlayerId === player.id) waitForChoice(room, io);
    } else if (!player.isReady) {
      player.isReady = true;
      const alive = alivePlayers(room);
      if (alive.every((p) => p.isReady)) {
        if (room.roundStatus === 'revealing') waitForReveals(io, room);
        else if (alive.some((p) => !isAutomatic(p))) return startRound(io, room);
      }
    }
  }
  broadcast(io, room);
}

export function rejoinRoom(io, socket, { roomId, playerToken }) {
  const room = rooms[roomId.toUpperCase()];
  const player = room?.players.find((p) => p.playerToken === playerToken);
  if (!player) {
    socket.emit('rejoinFailed');
    return;
  }

  // A page refresh may connect before the old socket is noticed as dead: the newest one wins.
  if (player.socketId !== socket.id && sessions[player.socketId]) {
    const old = player.socketId;
    delete sessions[old];
    io.to(old).emit('sessionReplaced');
    io.in(old).socketsLeave(room.id);
  }

  clearReconnectTimeout(player);
  player.disconnectedAt = null;
  player.socketId = socket.id;
  player.afkStrikes = 0;
  attach(io, socket, room, player);

  if (
    room.status === 'playing' &&
    room.roundStatus === 'choosing' &&
    room.activePlayerId === player.id
  ) {
    waitForChoice(room, io);
  }
  broadcast(io, room);
}
