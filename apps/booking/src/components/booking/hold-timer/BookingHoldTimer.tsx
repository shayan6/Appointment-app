import { useEffect, useState } from 'react';
import { useI18n } from '../../../i18n/useI18n';
import { formatCountdown, isolate } from '../../../utils/format';

/** Under this many seconds left, the timer turns amber. */
const WARN_BELOW_SECONDS = 120;

export interface BookingHoldTimerProps {
  /** When the hold runs out, in this device's clock (Date.now() + expiresInSeconds) */
  deadline: number;
  onExpire: () => void;
}

/** "Time reserved for you: 9:41", counting down. Calls onExpire at 0:00. */
export function BookingHoldTimer({ deadline, onExpire }: BookingHoldTimerProps) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());

  const secondsLeft = Math.max(0, Math.ceil((deadline - now) / 1000));
  const isExpired = secondsLeft === 0;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isExpired) onExpire();
  }, [isExpired, onExpire]);

  return (
    <p
      role="timer"
      className={`text-center text-sm ${secondsLeft < WARN_BELOW_SECONDS ? 'font-medium text-amber-800' : 'text-neutral-600'}`}
    >
      {t('hold.timer', { time: isolate(formatCountdown(secondsLeft)) })}
    </p>
  );
}
