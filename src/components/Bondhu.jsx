import neutral from '../assets/bondhu/neutral.webp';
import happy from '../assets/bondhu/happy.webp';
import content from '../assets/bondhu/content.webp';
import concerned from '../assets/bondhu/concerned.webp';
import sleepy from '../assets/bondhu/sleepy.webp';

// Bondhu, the eBondhu companion. Originals live in design/mascot/.
const IMAGES = { neutral, happy, content, concerned, sleepy };

export function Bondhu({ mood = 'neutral', size = 96, className = '', style }) {
  return (
    <img
      src={IMAGES[mood] || neutral}
      alt="Bondhu"
      width={size}
      height={size}
      draggable={false}
      className={`bondhu ${className}`}
      style={{ width: size, height: size, ...style }}
    />
  );
}

/**
 * Pick Bondhu's mood and what he says from the day so far.
 * Calm, short, never pushy.
 */
export function bondhuFor({ hour, due, done, checkin, isToday }, t) {
  if (!isToday) return { mood: 'neutral', line: t('Looking back at this day. You can still fill in what you did.') };
  if (checkin?.mood && checkin.mood <= 2) return { mood: 'concerned', line: t('Rough day? Go easy on yourself. Even one small thing counts.') };
  if (due > 0 && done >= due) return { mood: 'happy', line: t('Everything for today is done. Well earned.') };
  if (hour >= 23 || hour < 5) return { mood: 'sleepy', line: t('It’s late. Whatever is left can wait for tomorrow.') };
  if (done > 0) return { mood: 'content', line: t('{done} of {total} done. Keep the pace.', { done, total: due }) };
  if (hour < 12) return { mood: 'neutral', line: due ? t('Good morning. {n} things on today’s list.', { n: due }) : t('Good morning. Add a tracker and I’ll keep count with you.') };
  if (hour < 18) return { mood: 'neutral', line: due ? t('{n} things on today’s list. Start with the easiest one.', { n: due }) : t('Add a tracker and I’ll keep count with you.') };
  return { mood: 'content', line: due ? t('Evening. Still time for one or two of today’s things.') : t('Evening. A few lines in the journal before bed?') };
}
