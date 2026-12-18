export {
  VALID_ATTRIBUTES,
  MIN_PLAYERS,
  MAX_PLAYERS,
  DEFAULT_ROUND_LIMIT,
  REACTION_EMOJIS,
  STORAGE_KEYS
} from '../../../shared/constants.js';
import { ROUND_LIMITS } from '../../../shared/constants.js';

export const ROUND_OPTIONS = ROUND_LIMITS.map((value) => ({ value, label: value ? `${value}` : 'No limit' }));

export const ATTR_LABELS = {
  year: 'Release year',
  heaviness: 'Heaviness',
  complexity: 'Complexity',
  influence: 'Influence',
  duration: 'Length'
};

export const formatAttrValue = (key, value) => (key === 'duration' ? `${value} min` : `${value}`);

// These amps go to eleven.
export const METER_NOTCHES = 11;
export const getNotches = (percentile) =>
  Math.max(1, Math.min(METER_NOTCHES, Math.round((percentile / 100) * METER_NOTCHES)));
