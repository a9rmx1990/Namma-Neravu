import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n/index.js';
import PostCard from './PostCard.jsx';
import StatusTimeline from './StatusTimeline.jsx';
import NotificationBanner from './NotificationBanner.jsx';

const post = {
  id: 'p1', type: 'cleanup_drive', title: { en: 'River clean-up', kn: 'ನದಿ ಸ್ವಚ್ಛತೆ' }, ngoName: 'Hasiru Haadi Trust (Sample)', sample: true,
  venueName: 'River bank', area: 'jayanagar', slots: 20, slotsTaken: 19,
  startAt: new Date('2026-12-12T07:00:00+05:30'), endAt: new Date('2026-12-12T10:00:00+05:30'),
};
const renderCard = (props) => render(<MemoryRouter><PostCard post={post} {...props} /></MemoryRouter>);

describe.each(['en', 'kn'])('components in %s', (lang) => {
  beforeEach(() => i18n.changeLanguage(lang));
  it('PostCard shows title, verified badge, sample tag and live slots', () => {
    renderCard({ reasons: [{ key: 'match.reason.sameArea' }, { key: 'match.reason.fitsTime' }] });
    expect(screen.getByRole('heading', { name: lang === 'kn' ? 'ನದಿ ಸ್ವಚ್ಛತೆ' : 'River clean-up' })).toBeInTheDocument();
    expect(screen.getByText(i18n.t('common.verifiedNgo'))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('common.sample'))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('post.slotsLeft', { count: 1 }))).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText(i18n.t('match.reason.sameArea'))).toBeInTheDocument();
    expect(document.documentElement.lang).toBe(lang);
  });
  it('StatusTimeline marks steps up to the current one with text', () => {
    render(<StatusTimeline status="volunteers_found" />);
    expect(screen.getByText(i18n.t('track.status.volunteers_found'))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('track.current'))).toBeInTheDocument();
    expect(screen.getAllByText(i18n.t('track.completed'))).toHaveLength(2);
  });
  it('NotificationBanner links to the post and dismisses', () => {
    const onDismiss = vi.fn();
    const items = [{ id: 'n1', kind: 'newPost', params: { postId: 'p1', type: 'cleanup_drive', area: 'jayanagar', title: post.title } }];
    render(<MemoryRouter><NotificationBanner items={items} onDismiss={onDismiss} /></MemoryRouter>);
    const text = i18n.t('notify.newPost', { type: i18n.t('postType.cleanup_drive'), area: lang === 'kn' ? 'ಜಯನಗರ' : 'Jayanagar', title: lang === 'kn' ? post.title.kn : post.title.en });
    expect(screen.getByRole('link', { name: text })).toHaveAttribute('href', '/post/p1');
    fireEvent.click(screen.getByRole('button', { name: i18n.t('notify.dismiss') }));
    expect(onDismiss).toHaveBeenCalled();
  });
});

describe('charts', () => {
  beforeEach(() => i18n.changeLanguage('en'));
  it('ChartCard switches to a table; LineChart shows a legend for 2 series; DonutChart prints values', async () => {
    const { ChartCard, LineChart, DonutChart } = await import('./Charts.jsx');
    const series = [{ key: 'a', label: 'Applications', values: [1, 3] }, { key: 'c', label: 'Confirmed', values: [0, 2] }];
    render(
      <ChartCard title="Weekly" table={{ head: ['Week', 'Applications', 'Confirmed'], rows: [['1 Dec', 1, 0], ['8 Dec', 3, 2]] }}>
        <LineChart series={series} xLabels={['1 Dec', '8 Dec']} />
      </ChartCard>,
    );
    expect(screen.getByText('Applications')).toBeInTheDocument(); // legend
    fireEvent.click(screen.getByRole('button', { name: i18n.t('charts.showTable') }));
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '8 Dec' })).toBeInTheDocument();
    render(<DonutChart data={[{ key: 'x', label: 'Clean-up', value: 3 }, { key: 'y', label: 'Blood camp', value: 1 }]} />);
    expect(screen.getByText('3 · 75%')).toBeInTheDocument();
  });
});
