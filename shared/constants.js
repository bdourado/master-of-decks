export const VALID_ATTRIBUTES = ['year', 'heaviness', 'complexity', 'influence', 'duration'];

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 5;

// null = no limit: the match only ends when one player has every card.
export const ROUND_LIMITS = [10, 20, 30, 50, null];
export const DEFAULT_ROUND_LIMIT = 20;

// How long each phase lasts before the server moves the game along by itself.
export const TURN_LIMITS = {
  choosing: 30000,
  revealing: 15000,
  resolved: 12000
};

export const MAX_LIMBO_CHAIN = 3;
export const RECONNECT_GRACE_MS = 90000;
export const LOBBY_GRACE_MS = 20000;
export const MAX_AFK_STRIKES = 3;
export const BOT_THINK_MS = 1800;
// Pause between "everybody is ready" and the flip, so the chosen attribute can be read.
export const REVEAL_SUSPENSE_MS = 1400;
// Longer when there are eliminated humans watching, so they have time to place a bet.
export const SPECTATOR_SUSPENSE_MS = 4000;
export const REACTION_COOLDOWN_MS = 600;

export const DECK_ATTR_RANGES = {
  year: { min: 1970, max: 2013 },
  heaviness: { min: 58, max: 98 },
  complexity: { min: 40, max: 98 },
  influence: { min: 60, max: 100 },
  duration: { min: 29, max: 77.3 }
};

export const REACTION_EMOJIS = ['🤘', '💀', '🔥', '⚡', '🎸'];

export const STORAGE_KEYS = {
  nickname: 'mop_nickname',
  playerToken: 'mod_player_token',
  roomId: 'mod_room_id'
};
