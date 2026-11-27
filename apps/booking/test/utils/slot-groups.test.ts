import { describe, expect, it } from 'vitest';
import type { PublicSlot } from '@appt/shared';
import { groupSlots, partOfDay } from '../../src/utils/slot-groups';

const TZ = 'Asia/Karachi'; // UTC+5

function slotAt(utcTime: string): PublicSlot {
  const startsAt = `2026-11-30T${utcTime}:00.000Z`;
  return { startsAt, endsAt: startsAt, isAvailable: true };
}

describe('partOfDay', () => {
  it("uses the business's local time, not UTC", () => {
    expect(partOfDay('2026-11-30T06:59:00.000Z', TZ)).toBe('morning'); // 11:59 local
    expect(partOfDay('2026-11-30T07:00:00.000Z', TZ)).toBe('afternoon'); // 12:00 local
    expect(partOfDay('2026-11-30T12:00:00.000Z', TZ)).toBe('evening'); // 17:00 local
  });
});

describe('groupSlots', () => {
  it('keeps the order within each group and leaves out empty groups', () => {
    const groups = groupSlots([slotAt('04:00'), slotAt('04:30'), slotAt('09:00')], TZ);
    expect(groups.map((g) => [g.partOfDay, g.slots.length])).toEqual([
      ['morning', 2],
      ['afternoon', 1],
    ]);
  });
});
