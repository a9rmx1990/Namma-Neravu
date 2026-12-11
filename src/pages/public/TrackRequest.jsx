import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, Tag, ShieldCheck } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import StatusTimeline from '../../components/StatusTimeline.jsx';
import { Spinner, ErrorNotice } from '../../components/ui.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { useCall } from '../../hooks/useCall.js';
import { formatDay, formatTime } from '../../lib/format.js';

/** Public tracking page: category, area and status only (S13). */
export default function TrackRequest() {
  const { token } = useParams();
  const { t, i18n } = useTranslation();
  const [track, { error }] = useCall('trackRequest');
  const [data, setData] = useState(null);
  useEffect(() => {
    track({ token }).then(setData);
  }, [token, track]);

  return (
    <PageShell title={t('track.title')}>
      {!data && !error && <Spinner />}
      <ErrorNotice error={error} />
      {data && (
        <div className="flex flex-col gap-4">
          <div className="card flex flex-col gap-2">
            <p className="flex items-center gap-2"><Tag className="h-4 w-4 text-blue" aria-hidden="true" /><span className="text-muted">{t('track.category')}:</span><strong>{t(`category.${data.category}`)}</strong></p>
            <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-blue" aria-hidden="true" /><span className="text-muted">{t('track.area')}:</span><strong>{areaName(data.area, i18n.language)}</strong></p>
            <p className="text-sm text-muted">{t('track.updated', { when: `${formatDay(new Date(data.updatedAt), i18n.language)}, ${formatTime(new Date(data.updatedAt), i18n.language)}` })}</p>
          </div>
          <div className="card"><StatusTimeline status={data.status} /></div>
          <p className="flex items-start gap-2 text-sm text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />{t('track.privacy')}</p>
        </div>
      )}
    </PageShell>
  );
}
