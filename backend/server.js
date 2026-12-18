import express from 'express';
import { createServer } from 'http';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import cors from 'cors';
import {
  CreateRoomSchema,
  JoinRoomSchema,
  RejoinRoomSchema,
  SelectAttributeSchema,
  RemovePlayerSchema,
  SetMaxRoundsSchema,
  SpectatorGuessSchema,
  SendReactionSchema,
  parsePayload
} from './schemas.js';
import * as engine from './gameEngine.js';

const app = express();
app.use(cors());

// With a built frontend, a single process serves the whole game.
const distPath = fileURLToPath(new URL('../frontend/dist', import.meta.url));
if (existsSync(distPath)) app.use(express.static(distPath));

const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

io.on('connection', (socket) => {
  /** Validates the payload, runs the engine action and reports any error to the player. */
  const handle = (event, action, schema = null) => {
    socket.on(event, (payload) => {
      const parsed = schema ? parsePayload(schema, payload) : { ok: true };
      const error = parsed.ok ? action(io, socket, parsed.data)?.error : parsed.error;
      if (error) socket.emit('errorMsg', { message: error });
    });
  };

  handle('createRoom', engine.createRoom, CreateRoomSchema);
  handle('joinRoom', engine.joinRoom, JoinRoomSchema);
  handle('rejoinRoom', engine.rejoinRoom, RejoinRoomSchema);
  handle('leaveRoom', engine.leaveRoom);
  handle('addBot', engine.addBot);
  handle('removePlayer', engine.removeBot, RemovePlayerSchema);
  handle('setMaxRounds', engine.setMaxRounds, SetMaxRoundsSchema);
  handle('startGame', engine.startGame);
  handle('backToLobby', engine.backToLobby);
  handle('selectAttribute', engine.selectAttribute, SelectAttributeSchema);
  handle('revealCard', engine.revealCard);
  handle('nextRound', engine.nextRound);
  handle('spectatorGuess', engine.spectatorGuess, SpectatorGuessSchema);
  handle('sendReaction', engine.sendReaction, SendReactionSchema);
  socket.on('disconnect', () => engine.handleDisconnect(io, socket));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
