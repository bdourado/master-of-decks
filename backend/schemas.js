import { z } from 'zod';
import { VALID_ATTRIBUTES, REACTION_EMOJIS, MAX_PLAYERS, ROUND_LIMITS } from '../shared/constants.js';

const name = z.string().trim().max(15).optional();
const maxRounds = z.number().nullable().refine((n) => ROUND_LIMITS.includes(n), 'Invalid round limit');
const roomId = z.string().trim().min(1).max(12);

export const CreateRoomSchema = z.object({
  name,
  // When present, the room is filled with this many bots and the game starts right away.
  bots: z.number().int().min(1).max(MAX_PLAYERS - 1).optional(),
  maxRounds: maxRounds.optional()
});

export const SetMaxRoundsSchema = z.object({ maxRounds });

export const JoinRoomSchema = z.object({ roomId, name });

export const RejoinRoomSchema = z.object({ roomId, playerToken: z.string().uuid() });

export const SelectAttributeSchema = z.object({
  attribute: z.enum(VALID_ATTRIBUTES),
  usePowerRiff: z.boolean().optional()
});

export const RemovePlayerSchema = z.object({ playerId: z.string().min(1) });

export const SpectatorGuessSchema = z.object({ predictedWinnerId: z.string().min(1) });

export const SendReactionSchema = z.object({ emoji: z.enum(REACTION_EMOJIS) });

export function parsePayload(schema, payload) {
  const result = schema.safeParse(payload ?? {});
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, error: result.error.issues[0]?.message ?? 'Invalid payload' };
}
