import type { PublicSlot } from '@appt/shared';
import type { MessageKey } from '../../i18n/messages';

export type PartOfDay = 'morning' | 'afternoon' | 'evening';

export interface SlotGroup {
  partOfDay: PartOfDay;
  title: MessageKey;
  slots: PublicSlot[];
}

const TITLES: Record<PartOfDay, MessageKey> = {
  morning: 'dateTime.morning',
  afternoon: 'dateTime.afternoon',
  evening: 'dateTime.evening',
};

/** Morning before 12:00, afternoon before 17:00, evening after, in the business's time zone. */
export function partOfDay(isoInstant: string, timeZone: string): PartOfDay {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(
      new Date(isoInstant),
    ),
  );
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

/** Splits a day's times into morning / afternoon / evening, leaving out empty groups. */
export function groupSlots(slots: readonly PublicSlot[], timeZone: string): SlotGroup[] {
  const groups: SlotGroup[] = (['morning', 'afternoon', 'evening'] as const).map((part) => ({
    partOfDay: part,
    title: TITLES[part],
    slots: [],
  }));
  for (const slot of slots) {
    groups
      .find((group) => group.partOfDay === partOfDay(slot.startsAt, timeZone))
      ?.slots.push(slot);
  }
  return groups.filter((group) => group.slots.length > 0);
}
