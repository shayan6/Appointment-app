import type { PublicSlot } from '@appt/shared';
import { useI18n } from '../../../i18n/useI18n';
import { formatTime } from '../../../utils/format';
import { groupSlots } from '../../../utils/slot-groups';

export interface BookingTimeSlotsProps {
  slots: PublicSlot[];
  timeZone: string;
  selectedStartsAt: string | null;
  onSelect: (slot: PublicSlot) => void;
}

/** A day's start times, grouped into morning / afternoon / evening. Taken times are crossed out. */
export function BookingTimeSlots({
  slots,
  timeZone,
  selectedStartsAt,
  onSelect,
}: BookingTimeSlotsProps) {
  const { t, locale } = useI18n();

  return (
    <div className="flex flex-col gap-5">
      {groupSlots(slots, timeZone).map((group) => (
        <section key={group.partOfDay}>
          <h2 className="mb-2 text-sm font-medium text-neutral-500">{t(group.title)}</h2>
          <div role="radiogroup" aria-label={t(group.title)} className="grid grid-cols-3 gap-2">
            {group.slots.map((slot) => {
              const time = formatTime(slot.startsAt, locale, timeZone);
              const isSelected = slot.startsAt === selectedStartsAt;

              return (
                <button
                  key={slot.startsAt}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={slot.isAvailable ? time : `${time}, ${t('dateTime.taken')}`}
                  disabled={!slot.isAvailable}
                  onClick={() => onSelect(slot)}
                  className={`rounded-lg border px-2 py-2.5 text-sm font-medium whitespace-nowrap ${
                    isSelected
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-neutral-300 bg-white text-neutral-900 hover:border-teal-600'
                  } disabled:cursor-not-allowed disabled:border-neutral-200 disabled:bg-neutral-50 disabled:text-neutral-400 disabled:line-through`}
                >
                  <bdi>{time}</bdi>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
