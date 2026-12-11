import { useTranslation } from 'react-i18next';
import { Users, CalendarDays, Clock, MapPin } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { StatTile, Spinner, Notice } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useNgoClaims } from '../../hooks/useFirestore.js';
import { formatHours } from '../../lib/format.js';

/** Impact summary from confirmed claims. Need map is P2 (coming soon). */
export default function Impact() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const claims = useNgoClaims(profile.ngoId);
  if (claims.loading) return <PageShell title={t('impact.title')}><Spinner /></PageShell>;
  const confirmed = claims.data.filter((c) => c.status === 'confirmed');
  const hours = confirmed.reduce((s, c) => s + (c.hours ?? 0), 0);
  return (
    <PageShell title={t('impact.title')}>
      <div className="mb-6 grid grid-cols-2 gap-3">
        <StatTile icon={Users} value={new Set(confirmed.map((c) => c.uid)).size} label={t('impact.volunteers')} />
        <StatTile icon={CalendarDays} value={new Set(confirmed.map((c) => c.postId)).size} label={t('impact.activities')} />
        <StatTile icon={Clock} value={formatHours(hours)} label={t('impact.hours')} />
        <StatTile icon={MapPin} value={new Set(confirmed.map((c) => c.area)).size} label={t('impact.areas')} />
      </div>
      <Notice>{t('impact.needMapSoon')}</Notice>
    </PageShell>
  );
}
