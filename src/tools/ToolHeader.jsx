import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { PageHeader } from '../components/ui.jsx';

export function ToolHeader({ title, sub, children }) {
  const { t } = usePrefs();
  return (
    <>
      <Link to="/tools" className="btn ghost sm" style={{ marginBottom: 16 }}><ArrowLeft size={16} strokeWidth={1.5} />{t('Tools')}</Link>
      <PageHeader title={title} sub={sub}>{children}</PageHeader>
    </>
  );
}
