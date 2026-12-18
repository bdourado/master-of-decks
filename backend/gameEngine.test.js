import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as engine from './gameEngine.js';
import { TURN_LIMITS, RECONNECT_GRACE_MS, LOBBY_GRACE_MS, VALID_ATTRIBUTES } from '../shared/constants.js';

let seq = 0;
let sockets;

const io = {
  to: (target) => ({
    emit: (event, payload) => sockets.get(target)?.receive(event, payload)
  }),
  in: () => ({ socketsLeave() {} })
};

function connect() {
  const socket = {
    id: `socket_${++seq}`,
    events: [],
    receive(event, payload) {
      this.events.push(event);
      if (event === 'roomUpdated') this.state = payload;
      if (event === 'sessionInfo') this.session = payload;
    },
    emit(event, payload) {
      this.receive(event, payload);
    },
    join() {},
    leave() {}
  };
  sockets.set(socket.id, socket);
  return socket;
}

function lobby(humans) {
  const all = Array.from({ length: humans }, connect);
  engine.createRoom(io, all[0], { name: 'Host' });
  const roomId = all[0].session.roomId;
  all.slice(1).forEach((s, i) => engine.joinRoom(io, s, { roomId, name: `P${i}` }));
  return { all, room: engine.rooms[roomId] };
}

const totalCards = (room) => room.limbo.length + room.players.reduce((n, p) => n + p.cards.length, 0);
const card = (values = {}, extra = {}) => ({
  id: Math.random(),
  album: 'x',
  attributes: { year: 1990, heaviness: 80, complexity: 80, influence: 80, duration: 40, ...values },
  ...extra
});

/** Puts the first player on turn with the given hands. */
function rig(room, hands) {
  room.limbo = [];
  room.players.forEach((p, i) => (p.cards = hands[i]));
  room.activePlayerId = room.players[0].id;
}

beforeEach(() => {
  sockets = new Map();
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
});
afterEach(() => {
  Object.keys(engine.rooms).forEach((id) => delete engine.rooms[id]);
  mock.timers.reset();
});

test('needs 2 players to start and refuses a 6th', () => {
  const solo = lobby(1);
  assert.match(engine.startGame(io, solo.all[0]).error, /At least 2/);

  const { all, room } = lobby(5);
  assert.equal(room.players.length, 5);
  assert.match(engine.joinRoom(io, connect(), { roomId: room.id }).error, /Maximum 5/);
  assert.match(engine.addBot(io, all[0]).error, /Maximum 5/);
});

for (let bots = 1; bots <= 4; bots++) {
  test(`match against ${bots} bot(s) reaches a winner with all 50 cards`, () => {
    const socket = connect();
    engine.createRoom(io, socket, { name: 'Solo', bots, maxRounds: null });
    const room = engine.rooms[socket.session.roomId];
    assert.equal(room.players.length, bots + 1);

    for (let i = 0; i < 20000 && room.status === 'playing'; i++) {
      assert.equal(totalCards(room), 50);
      const me = socket.state.players.find((p) => p.id === socket.state.selfId);
      const myTurn = room.roundStatus === 'choosing' && room.activePlayerId === me.id;
      if (myTurn) {
        engine.selectAttribute(io, socket, {
          attribute: VALID_ATTRIBUTES[i % 5],
          usePowerRiff: me.powerRiffAvailable
        });
      } else if (room.roundStatus === 'revealing' && !me.isReady) engine.revealCard(io, socket);
      else if (room.roundStatus === 'resolved') engine.nextRound(io, socket);
      else mock.timers.tick(1000);
    }
    assert.equal(room.status, 'finished');
    assert.equal(totalCards(room), 50);
    assert.ok(socket.state.roundResults.gameWinner);
  });
}

test('lowest year wins, and only the owner sees the top card', () => {
  const { all, room } = lobby(2);
  engine.startGame(io, all[0]);
  rig(room, [[card({ year: 1980 }), card()], [card({ year: 1970 }), card()]]);
  engine.selectAttribute(io, all[0], { attribute: 'year' });
  const seenByOther = all[1].state.players;
  assert.equal(seenByOther[0].topCard, null);
  assert.ok(seenByOther[1].topCard);

  engine.revealCard(io, all[1]);
  mock.timers.tick(5000);
  assert.equal(room.roundResults.winnerId, room.players[1].id);
  // The next card must not leak while results are on screen.
  assert.equal(all[0].state.players[0].topCard, null);
});

test('ties go to the limbo; a tie on the last cards is broken', () => {
  const { all, room } = lobby(2);
  engine.startGame(io, all[0]);
  rig(room, [[card(), card({ heaviness: 90 })], [card(), card({ heaviness: 70 })]]);
  engine.selectAttribute(io, all[0], { attribute: 'year' });
  engine.revealCard(io, all[1]);
  mock.timers.tick(5000);
  assert.equal(room.roundResults.isTie, true);
  assert.equal(room.limbo.length, 2);

  all.forEach((s) => engine.nextRound(io, s));
  engine.selectAttribute(io, all[0], { attribute: 'year' });
  engine.revealCard(io, all[1]);
  mock.timers.tick(5000);
  assert.equal(room.status, 'finished');
  assert.equal(room.roundResults.suddenDeath, true);
  assert.equal(room.roundResults.gameWinnerId, room.players[0].id);
  assert.equal(room.players[0].cards.length, 4);
});

test('power riff steals one extra card and never duplicates cards', () => {
  const { all, room } = lobby(2);
  engine.startGame(io, all[0]);
  rig(room, [[card({ heaviness: 98 })], [card(), card(), card()]]);
  engine.selectAttribute(io, all[0], { attribute: 'heaviness', usePowerRiff: true });
  engine.revealCard(io, all[1]);
  mock.timers.tick(5000);
  assert.equal(room.players[0].cards.length, 3);
  assert.equal(room.players[1].cards.length, 1);
});

test('wildcard keeps values inside the scale of the attribute', () => {
  const wild = card({ year: 1970, duration: 42.1 }, { special: 'eddie' });
  assert.equal(engine.getEffectiveAttributeValue(wild, 'year'), 1970);
  assert.equal(engine.getEffectiveAttributeValue(wild, 'duration'), 77.3);
});

test('leaving mid-match hands the win to the last one standing', () => {
  const { all, room } = lobby(2);
  engine.startGame(io, all[0]);
  engine.leaveRoom(io, all[0]);
  assert.equal(room.status, 'finished');
  assert.equal(room.roundResults.gameWinnerId, room.players[0].id);
  assert.equal(room.players[0].isHost, true);
});

test('leaving on your own turn passes the turn', () => {
  const { all, room } = lobby(3);
  engine.startGame(io, all[0]);
  const active = all.find((s) => s.state.selfId === room.activePlayerId);
  engine.leaveRoom(io, active);
  assert.equal(room.status, 'playing');
  assert.equal(totalCards(room), 50);
  assert.ok(room.players.some((p) => p.id === room.activePlayerId));
  mock.timers.tick(TURN_LIMITS.choosing);
  assert.equal(room.roundStatus, 'revealing');
});

test('reconnecting keeps identity, cards and the turn', () => {
  const { all, room } = lobby(2);
  engine.startGame(io, all[0]);
  rig(room, [[card(), card()], [card(), card()]]);
  const before = room.players[0].id;
  engine.handleDisconnect(io, all[0]);
  const back = connect();
  engine.rejoinRoom(io, back, all[0].session);
  assert.equal(back.state.selfId, before);
  assert.equal(back.state.activePlayerId, before);
  assert.ok(back.state.turnRemainingMs > 0);
  assert.equal(engine.selectAttribute(io, back, { attribute: 'year' }), undefined);
  assert.equal(room.roundStatus, 'revealing');
});

test('refresh before the old socket dies takes over the session', () => {
  const { all, room } = lobby(2);
  const back = connect();
  engine.rejoinRoom(io, back, all[0].session);
  engine.handleDisconnect(io, all[0]);
  assert.equal(room.players[0].disconnectedAt, null);
  assert.ok(all[0].events.includes('sessionReplaced'));
});

test('a room left only with bots is deleted', () => {
  const socket = connect();
  engine.createRoom(io, socket, { name: 'Solo', bots: 2 });
  engine.handleDisconnect(io, socket);
  assert.equal(Object.keys(engine.rooms).length, 1);
  mock.timers.tick(RECONNECT_GRACE_MS);
  assert.equal(Object.keys(engine.rooms).length, 0);
});

test('lobby survives a refresh and then forgets who never came back', () => {
  const { all, room } = lobby(2);
  engine.handleDisconnect(io, all[0]);
  assert.equal(room.players.length, 2);
  mock.timers.tick(LOBBY_GRACE_MS);
  assert.equal(room.players.length, 1);
  assert.equal(room.players[0].isHost, true);
});

test('an idle table keeps moving and ends by itself', () => {
  const { all, room } = lobby(3);
  engine.startGame(io, all[0]);
  for (let i = 0; i < 2000 && room.status === 'playing'; i++) mock.timers.tick(5000);
  assert.equal(room.status, 'finished');
});

test('the host can reopen the lobby after the match', () => {
  const { all, room } = lobby(3);
  engine.startGame(io, all[0]);
  engine.leaveRoom(io, all[2]);
  engine.leaveRoom(io, all[1]);
  assert.equal(room.status, 'finished');
  engine.backToLobby(io, all[0]);
  assert.equal(room.status, 'lobby');
  engine.addBot(io, all[0]);
  assert.equal(engine.startGame(io, all[0]), undefined);
  assert.equal(totalCards(room), 50);
});

/** Plays one round where the first player picks heaviness. */
function playRound(room, all) {
  engine.selectAttribute(io, all[0], { attribute: 'heaviness' });
  engine.revealCard(io, all[1]);
  mock.timers.tick(5000);
}

test('at the round limit the player with most cards wins', () => {
  const { all, room } = lobby(2);
  engine.setMaxRounds(io, all[0], { maxRounds: 10 });
  engine.startGame(io, all[0]);
  rig(room, [[card({ heaviness: 90 }), card()], [card(), card(), card(), card(), card()]]);
  room.roundNumber = 10;
  playRound(room, all);
  assert.equal(room.status, 'finished');
  assert.equal(room.roundResults.byRoundLimit, true);
  // Player 1 won the duel (3 cards) but player 2 still holds more (4).
  assert.equal(room.roundResults.winnerId, room.players[0].id);
  assert.equal(room.roundResults.gameWinnerId, room.players[1].id);
});

test('a shared lead at the limit goes to extra rounds', () => {
  const { all, room } = lobby(2);
  engine.setMaxRounds(io, all[0], { maxRounds: 10 });
  engine.startGame(io, all[0]);
  rig(room, [[card({ heaviness: 90 }), card({ heaviness: 90 })], [card(), card(), card(), card()]]);
  room.roundNumber = 10;
  playRound(room, all);
  assert.equal(room.players[0].cards.length, room.players[1].cards.length);
  assert.equal(room.status, 'playing');
  all.forEach((s) => engine.nextRound(io, s));
  room.players[0].cards[0] = card({ heaviness: 95 });
  playRound(room, all);
  assert.equal(room.status, 'finished');
  assert.equal(room.roundResults.gameWinnerId, room.players[0].id);
});

test('without a limit the match goes past every option', () => {
  const { all, room } = lobby(2);
  engine.setMaxRounds(io, all[0], { maxRounds: null });
  engine.startGame(io, all[0]);
  rig(room, [[card({ heaviness: 90 }), card()], [card(), card(), card(), card()]]);
  room.roundNumber = 500;
  playRound(room, all);
  assert.equal(room.status, 'playing');
});

test('only the host changes the limit, and only in the lobby', () => {
  const { all, room } = lobby(2);
  assert.ok(engine.setMaxRounds(io, all[1], { maxRounds: 10 }).error);
  engine.startGame(io, all[0]);
  assert.ok(engine.setMaxRounds(io, all[0], { maxRounds: 10 }).error);
  assert.equal(room.maxRounds, 20);
});
