import type { Finding, Score, RiskLevel } from '../types.js';

const BAD_POINTS = 3;
const WARNING_POINTS = 1;

export function calculateScore(findings: Finding[]): Score {
  const points = findings.reduce((sum, f) => {
    if (f.status === 'bad') return sum + BAD_POINTS;
    if (f.status === 'warning') return sum + WARNING_POINTS;
    return sum;
  }, 0);

  let level: RiskLevel;
  if (points <= 3) level = 'LOW';
  else if (points <= 7) level = 'MEDIUM';
  else if (points <= 12) level = 'HIGH';
  else level = 'CRITICAL';

  return { points, level };
}
