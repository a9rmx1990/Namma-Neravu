import { useTranslation } from 'react-i18next';
import { posterUrl } from '../lib/poster.js';

/**
 * Activity poster: AI art (D-034) with the real title, time and place drawn by the app on top, so the text is always exact
 * and works in Kannada. The art itself never contains text.
 * @param {{ path: string, title: string, when: string, place: string, ngoName?: string }} props
 */
export default function Poster({ path, title, when, place, ngoName }) {
  const { t } = useTranslation();
  return (
    <figure className="relative mx-auto aspect-[3/4] w-full max-w-sm overflow-hidden rounded-2xl border border-line bg-card">
      <img src={posterUrl(path)} alt={t('poster.alt', { title })} className="absolute inset-0 h-full w-full object-cover" />
      <figcaption className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-linear-to-t from-navy via-navy/85 to-transparent p-5 pt-16 text-white">
        <strong className="text-2xl leading-tight">{title}</strong>
        <span className="font-bold">{when}</span>
        <span>{place}</span>
        {ngoName && <span className="text-sm opacity-90">{ngoName}</span>}
      </figcaption>
    </figure>
  );
}
