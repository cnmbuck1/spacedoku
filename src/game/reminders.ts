// Daily reminders (Chris, 2026-12-08): opt-in local notifications, at most one a day. The plan is rebuilt every time
// the app opens or the Daily is solved, so it always reflects today:
//   today      7 PM "Your streak ends tonight", only if there is a streak, today's Daily is unsolved and no streak
//              freeze would cover it
//   next days  9 AM "Today's puzzle is ready", for the next three days (then they stop, so a player who has left
//              isn't nagged)
// No DOM here, so it is unit tested.

export interface Reminder { id: number; at: Date; title: string; body: string }

export const MORNING_HOUR = 9;
export const EVENING_HOUR = 19;
/** Days ahead to schedule the morning reminder. */
export const DAYS_AHEAD = 3;

export function planReminders(o: {
  now: Date; today: number; solvedToday: boolean; streak: number; endsTonight: boolean; dailyNumber: (day: number) => number;
}): Reminder[] {
  const out: Reminder[] = [];
  const at = (dayOffset: number, hour: number) => new Date(o.now.getFullYear(), o.now.getMonth(), o.now.getDate() + dayOffset, hour, 0, 0);
  const tonight = at(0, EVENING_HOUR);
  if (!o.solvedToday && o.endsTonight && o.streak > 0 && o.now < tonight) {
    out.push({ id: 100, at: tonight, title: 'Your streak ends tonight', body: `Keep your ${o.streak}-day Daily streak alive. Today's puzzle is waiting.` });
  }
  // The streak the player can extend tomorrow (if they solve today, or a freeze covers today).
  const streakTomorrow = o.solvedToday ? o.streak : o.endsTonight ? 0 : o.streak;
  for (let k = 1; k <= DAYS_AHEAD; k++) {
    const n = o.dailyNumber(o.today + k);
    const body = k === 1 && streakTomorrow > 0
      ? `Daily #${n} is ready. Keep your ${streakTomorrow}-day streak going.`
      : k === DAYS_AHEAD ? `Blip found a new crystal puzzle for you. Daily #${n} is ready.` : `Daily #${n} is ready. A fresh crystal puzzle, the same for everyone.`;
    out.push({ id: 100 + k, at: at(k, MORNING_HOUR), title: "Today's puzzle is ready", body });
  }
  return out;
}
