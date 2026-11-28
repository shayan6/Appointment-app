import type { SlotDay } from '@appt/shared';
import { useI18n } from '../../../i18n/useI18n';
import { formatDate, formatDayMonth, formatWeekday } from '../../../utils/format';

export interface BookingDayStripProps {
  days: SlotDay[];
  selectedDate: string | null;
  onSelect: (date: string) => void;
}

/** The next days as a scrollable row of buttons: weekday, date, and how many times are free. */
export function BookingDayStrip({ days, selectedDate, onSelect }: BookingDayStripProps) {
  const { t, locale } = useI18n();

  function dayName(index: number, date: string): string {
    if (index === 0) return t('dateTime.today');
    if (index === 1) return t('dateTime.tomorrow');
    return formatWeekday(date, locale);
  }

  function availability(day: SlotDay): string {
    if (day.isClosed) return t('dateTime.closed');
    const free = day.slots.filter((slot) => slot.isAvailable).length;
    return free === 0 ? t('dateTime.noneLeft') : t('dateTime.freeCount', { count: free });
  }

  return (
    <div
      role="radiogroup"
      aria-label={t('dateTime.days')}
      className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2"
    >
      {days.map((day, index) => {
        const hasFreeTimes = day.slots.some((slot) => slot.isAvailable);
        const isSelected = day.date === selectedDate;

        return (
          <button
            key={day.date}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`${formatDate(day.date, locale, 'long')}, ${availability(day)}`}
            disabled={!hasFreeTimes}
            onClick={() => onSelect(day.date)}
            className={`flex w-20 shrink-0 snap-start flex-col items-center rounded-xl border px-2 py-2 text-center ${
              isSelected
                ? 'border-teal-700 bg-teal-700 text-white'
                : 'border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400'
            } disabled:cursor-not-allowed disabled:border-neutral-100 disabled:bg-neutral-100 disabled:text-neutral-400`}
          >
            <span className="text-xs font-medium">{dayName(index, day.date)}</span>
            <span className="text-sm font-semibold whitespace-nowrap">
              {formatDayMonth(day.date, locale)}
            </span>
            <span
              className={`mt-0.5 text-[11px] ${isSelected ? 'text-teal-100' : 'text-neutral-500'}`}
            >
              {availability(day)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
