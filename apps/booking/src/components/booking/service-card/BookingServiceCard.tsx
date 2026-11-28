import type { PublicService } from '@appt/shared';
import { useI18n } from '../../../i18n/useI18n';
import { formatDuration, formatPrice } from '../../../utils/format';

export interface BookingServiceCardProps {
  service: PublicService;
  isSelected: boolean;
  onSelect: (serviceId: string) => void;
}

/**
 * One service as a selectable card: name, description, duration and price.
 * Name and description are shown as the business entered them; <bdi> keeps their
 * punctuation right when, say, English text appears on the Urdu page.
 */
export function BookingServiceCard({ service, isSelected, onSelect }: BookingServiceCardProps) {
  const { t, locale } = useI18n();

  return (
    <button
      type="button"
      role="radio"
      aria-checked={isSelected}
      onClick={() => onSelect(service.id)}
      className={`w-full rounded-xl border bg-white p-4 text-start transition-colors ${
        isSelected
          ? 'border-teal-600 ring-2 ring-teal-600'
          : 'border-neutral-200 hover:border-neutral-400'
      }`}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-start font-medium">
            <bdi>{service.name}</bdi>
          </span>
          {service.description && (
            <span className="mt-1 block text-start text-sm text-neutral-600">
              <bdi>{service.description}</bdi>
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className={`mt-1 size-5 shrink-0 rounded-full border-2 ${
            isSelected ? 'border-[6px] border-teal-600' : 'border-neutral-300'
          }`}
        />
      </span>
      <span className="mt-3 flex items-center gap-2 text-sm">
        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-neutral-700">
          {formatDuration(service.durationMinutes, t)}
        </span>
        <span className="font-semibold text-neutral-900">
          {formatPrice(service.price, locale, t)}
        </span>
      </span>
    </button>
  );
}
