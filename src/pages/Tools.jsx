import { Link } from 'react-router-dom';
import { Timer, Wind, AudioLines, Leaf } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { PageHeader } from '../components/ui.jsx';

export default function Tools() {
  const { t } = usePrefs();
  const tools = [
    { to: '/tools/focus', icon: Timer, title: t('Focus timer'), desc: t('Work in focused blocks with short breaks. Sessions count towards your study time.') },
    { to: '/tools/sounds', icon: AudioLines, title: t('Sounds'), desc: t('Rain, sea and wind, made on your device. Good for studying or sleeping.') },
    { to: '/tools/breathe', icon: Wind, title: t('Breathing'), desc: t('A minute or two of slow, guided breathing to settle down.') },
    { to: '/tools/meditate', icon: Leaf, title: t('Meditation'), desc: t('Short guided sits, from three to ten minutes.') },
  ];
  return (
    <div className="page">
      <PageHeader title={t('Tools')} sub={t('Small things that help you study and rest')} />
      <div className="grid cols-2">
        {tools.map(({ to, icon: I, title, desc }) => (
          <Link key={to} to={to} className="card tool">
            <span className="tool-ico"><I size={18} strokeWidth={1.5} /></span>
            <div><h3>{title}</h3><p>{desc}</p></div>
          </Link>
        ))}
      </div>
    </div>
  );
}
