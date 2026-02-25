import type { ProfileName, SecurityProfileDef } from '../types.js';
import { cautious } from './cautious.js';
import { lockdown } from './lockdown.js';
import { developer } from './developer.js';
import { paranoid } from './paranoid.js';

export const PROFILES: Record<ProfileName, SecurityProfileDef> = {
  cautious,
  lockdown,
  developer,
  paranoid,
};

export const PROFILE_NAMES = Object.keys(PROFILES) as ProfileName[];

export function getProfile(name: string): SecurityProfileDef {
  if (!PROFILES[name as ProfileName]) {
    throw new Error(
      `Unknown profile "${name}". Available profiles: ${PROFILE_NAMES.join(', ')}`
    );
  }
  return PROFILES[name as ProfileName];
}
