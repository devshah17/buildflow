import { endOfDay, startOfDay, subDays } from 'date-fns';

export type DashboardRangeOption = '7d' | '14d' | '30d' | '90d' | 'custom';

/**
 * Resolves inclusive start/end Date bounds for dashboard analytics ranges.
 */
export function resolveDashboardDateBounds(options: {
  range: DashboardRangeOption;
  from?: Date;
  to?: Date;
  now?: Date;
}): { start: Date; end: Date } {
  const now = options.now ?? new Date();
  if (options.range === 'custom' && options.from && options.to) {
    return { start: startOfDay(options.from), end: endOfDay(options.to) };
  }

  const daysMap: Record<'7d' | '14d' | '30d' | '90d', number> = {
    '7d': 7,
    '14d': 14,
    '30d': 30,
    '90d': 90,
  };
  const days = options.range === 'custom' ? 30 : daysMap[options.range];

  return {
    start: startOfDay(subDays(now, days - 1)),
    end: endOfDay(now),
  };
}
