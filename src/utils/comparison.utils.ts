import { MetricComparison } from '../models/domain';
import { SECONDS_PER_HOUR, SECONDS_PER_MINUTE } from './date.utils';
import { formatNumber } from './format.utils';

export interface ComparisonBadge {
  text: string;
  direction: 'up' | 'down' | 'flat';
}

export function formatPercentDelta(comp: MetricComparison): string {
  if (comp.percentChange === null) return '';
  const rounded = Math.round(comp.percentChange);
  if (rounded === 0) return '';
  const sign = rounded > 0 ? '+' : '';
  return ` (${sign}${rounded}%)`;
}

function buildComparisonBadge(
  diff: number,
  prevYear: number,
  formatText: (direction: 'up' | 'down', sign: '+' | '-') => string
): ComparisonBadge {
  if (diff === 0) {
    return { text: `Same as ${prevYear}`, direction: 'flat' };
  }
  const direction: 'up' | 'down' = diff > 0 ? 'up' : 'down';
  const sign: '+' | '-' = direction === 'up' ? '+' : '-';
  return {
    text: formatText(direction, sign),
    direction
  };
}

export function buildIntegerComparisonBadge(
  delta: number,
  prevYear: number,
  moreWord: string,
  lessWord: string,
  unit = ''
): ComparisonBadge {
  const diff = Math.round(delta);
  const abs = Math.abs(diff);
  return buildComparisonBadge(diff, prevYear, (direction, sign) => {
    const word = direction === 'up' ? moreWord : lessWord;
    return `${sign}${formatNumber(abs)}${unit} ${word} than ${prevYear}`;
  });
}

export function buildMinutesComparisonBadge(
  currentSeconds: number,
  prevSeconds: number,
  prevYear: number
): ComparisonBadge {
  const diffMins = Math.round(currentSeconds / SECONDS_PER_MINUTE) - Math.round(prevSeconds / SECONDS_PER_MINUTE);
  return buildComparisonBadge(diffMins, prevYear, (direction, sign) => {
    const word = direction === 'up' ? 'more' : 'less';
    return `${sign}${formatNumber(Math.abs(diffMins))}m ${word} than ${prevYear}`;
  });
}

export function buildPagesComparisonBadge(
  comp: MetricComparison,
  prevYear: number
): ComparisonBadge {
  const diff = Math.round(comp.delta);
  const pctText = formatPercentDelta(comp);
  return buildComparisonBadge(diff, prevYear, (_direction, sign) => {
    return `${sign}${formatNumber(Math.abs(diff))} p${pctText} vs ${prevYear}`;
  });
}

export function buildDurationComparisonBadge(
  currentSeconds: number,
  comp: MetricComparison,
  prevYear: number
): ComparisonBadge {
  const currentHours = Math.round((currentSeconds / SECONDS_PER_HOUR) * 10) / 10;
  const prevHours = Math.round((comp.prevValue / SECONDS_PER_HOUR) * 10) / 10;
  const diffHours = Math.round((currentHours - prevHours) * 10) / 10;
  const diffMins = Math.round(currentSeconds / SECONDS_PER_MINUTE) - Math.round(comp.prevValue / SECONDS_PER_MINUTE);

  const effectiveDiff = Math.abs(diffHours) < 0.1 && diffMins === 0
    ? 0
    : (diffHours !== 0 ? diffHours : diffMins);

  return buildComparisonBadge(effectiveDiff, prevYear, (_direction, sign) => {
    const absText = Math.abs(diffHours) >= 1
      ? `${formatNumber(Math.abs(diffHours), 1)}h`
      : `${formatNumber(Math.abs(diffMins))}m`;
    return `${sign}${absText}${formatPercentDelta(comp)} vs ${prevYear}`;
  });
}
