import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import i18n from '../../i18n/index.js';
import CommunityMap from './CommunityMap.jsx';
import { present, AreaList, AreaDetails, Legend } from './AreaPanels.jsx';
import Insights from './Insights.jsx';
import PostsMap from '../PostsMap.jsx';
import { areaRows, aggregateNeeds, aggregateVolunteers } from '../../../functions/src/lib/communityMap.js';

// jsdom can't load the Google Maps API: stand-ins render markers as buttons and let a test pick the load status.
const status = vi.hoisted(() => ({ value: 'LOADED' }));
vi.mock('@vis.gl/react-google-maps', () => ({
  APIProvider: ({ children }) => children,
  Map: ({ children }) => <div data-testid="map">{children}</div>,
  AdvancedMarker: ({ children, onClick, title }) => <button type="button" title={title} onClick={onClick}>{children}</button>,
  Circle: ({ center }) => <i data-testid="heat" data-lat={center.lat} />,
  useMap: () => null,
  Pin: ({ glyph }) => <i data-testid="pin">{glyph}</i>,
  AdvancedMarkerAnchorPoint: { CENTER: 'CENTER' },
  useApiLoadingStatus: () => status.value,
  APILoadingStatus: { FAILED: 'FAILED', AUTH_FAILURE: 'AUTH_FAILURE', LOADED: 'LOADED' },
}));

const NOW = new Date('2026-12-12T10:00:00+05:30');
const vol = (homeArea, windows) => ({ role: 'volunteer', homeArea, availability: { optIn: true, windows, confirmedAt: NOW } });
const needs = aggregateNeeds([
  { area: 'jayanagar', category: 'cleanup', status: 'received' }, { area: 'jayanagar', category: 'education', status: 'received' },
  { area: 'jayanagar', category: 'cleanup', status: 'received' }, { area: 'whitefield', category: 'health', status: 'received' },
]);
const vols = aggregateVolunteers([vol('jayanagar', ['satMorning']), vol('jayanagar', ['satMorning']), vol('jayanagar', ['satMorning']), vol('whitefield', ['evening'])], NOW);
const rowsFor = (category = 'all') => areaRows(needs, vols, category, null);
const itemsFor = (view, category) => rowsFor(category).map((r) => ({ ...r, name: r.id, ...present(r, view, i18n.t.bind(i18n)) }));

describe.each(['en', 'kn'])('community map in %s', (lang) => {
  beforeEach(() => { i18n.changeLanguage(lang); status.value = 'LOADED'; });
  it('one marker per area; clicking selects it', () => {
    const onSelect = vi.fn();
    render(<CommunityMap apiKey="k" mapId="m" items={itemsFor('needs')} selected={null} onSelect={onSelect} />);
    expect(screen.getAllByRole('button')).toHaveLength(12);
    fireEvent.click(screen.getByTitle(`jayanagar: ${i18n.t('community.requests', { count: 3 })}`));
    expect(onSelect).toHaveBeenCalledWith('jayanagar');
  });
  it('heat covers every area with a count for the chosen measure; hidden groups get none (D-032)', () => {
    const { rerender } = render(<CommunityMap apiKey="k" mapId="m" items={itemsFor('volunteers')} selected={null} onSelect={() => {}} />);
    expect(screen.queryAllByTestId('heat')).toHaveLength(0); // no heat asked for (demand view)
    rerender(<CommunityMap apiKey="k" mapId="m" items={itemsFor('volunteers')} selected={null} onSelect={() => {}} heat="volunteers" />);
    expect(screen.getAllByTestId('heat')).toHaveLength(3); // Jayanagar only: Whitefield's 1 volunteer is suppressed
    rerender(<CommunityMap apiKey="k" mapId="m" items={itemsFor('needs')} selected={null} onSelect={() => {}} heat="requests" />);
    expect(screen.getAllByTestId('heat')).toHaveLength(6); // Jayanagar and Whitefield, 3 rings each
  });
  it('upcoming activities show as locate markers that open the activity', () => {
    const onProgram = vi.fn();
    render(<CommunityMap apiKey="k" mapId="m" items={[]} selected={null} onSelect={() => {}} onProgram={onProgram}
      programs={[{ id: 'p1', lat: 12.93, lng: 77.62, title: { en: 'Lake clean-up' } }]} />);
    fireEvent.click(screen.getByTitle('Lake clean-up'));
    expect(onProgram).toHaveBeenCalledWith('p1');
  });
  it('no key or a refused load shows a notice instead of a broken map', () => {
    const { unmount } = render(<CommunityMap apiKey="" items={[]} onSelect={() => {}} />);
    expect(screen.getByText(i18n.t('community.noKey'))).toBeInTheDocument();
    unmount();
    status.value = 'AUTH_FAILURE';
    render(<CommunityMap apiKey="k" items={itemsFor('needs')} onSelect={() => {}} />);
    expect(screen.getByText(i18n.t('community.mapUnavailable'))).toBeInTheDocument();
    expect(screen.queryByTestId('map')).toBeNull();
  });
  it('list follows the view and category; small volunteer groups show no number', () => {
    const { rerender } = render(<AreaList items={itemsFor('needs', 'cleanup')} onSelect={() => {}} />);
    expect(screen.getByText(i18n.t('community.requests', { count: 2 }))).toBeInTheDocument();
    rerender(<AreaList items={itemsFor('volunteers')} onSelect={() => {}} />);
    expect(screen.getByText(i18n.t('community.volunteers', { count: 3 }))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('community.few'))).toBeInTheDocument(); // whitefield: 1 volunteer
    expect(screen.queryByText(i18n.t('community.volunteers', { count: 1 }))).toBeNull();
  });
  it('details show breakdowns and the indicative label; legend uses words', () => {
    const row = rowsFor().find((r) => r.id === 'whitefield');
    render(<><AreaDetails row={row} name="Whitefield" onClose={() => {}} /><Legend view="demand" /></>);
    expect(screen.getAllByText(i18n.t('community.band.shortage')).length).toBeGreaterThan(0);
    expect(screen.getByText(i18n.t('community.indicative'))).toBeInTheDocument();
    expect(screen.getByText(`${i18n.t('category.health')}: 1`)).toBeInTheDocument();
    expect(screen.getByText(i18n.t('community.noHistory'))).toBeInTheDocument();
  });
});

describe('Insights panel (D-031)', () => {
  beforeEach(() => i18n.changeLanguage('en'));
  const insight = { summary: '4 open requests.', observations: [{ text: 'Jayanagar has 3.', areaIds: ['jayanagar'] }], recommendations: [{ text: 'Try a drive.', areaIds: [] }], limitations: ['Opt-in only.'] };
  it('asks on demand, then shows the labelled answer in separate lists with no action buttons', () => {
    const onAsk = vi.fn();
    const { rerender } = render(<Insights result={null} pending={false} error={null} onAsk={onAsk} />);
    fireEvent.click(screen.getByRole('button', { name: i18n.t('community.insights.ask') }));
    expect(onAsk).toHaveBeenCalled();
    rerender(<Insights result={{ insight, dataAsOf: NOW.toISOString() }} pending={false} error={null} onAsk={onAsk} />);
    expect(screen.getByText(/AI-generated/)).toBeInTheDocument();
    for (const text of ['Jayanagar has 3.', 'Try a drive.', 'Opt-in only.']) expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('a rejected answer and the daily limit each get a plain message', () => {
    render(<Insights result={{ insight: null, dataAsOf: null }} pending={false} error={{ code: 'RATE_LIMITED' }} onAsk={() => {}} />);
    expect(screen.getByText(i18n.t('community.insights.unavailable'))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('community.insights.limit'))).toBeInTheDocument();
  });
});

describe('PostsMap (volunteer feed)', () => {
  beforeEach(() => i18n.changeLanguage('en'));
  const post = (id, title, lat = 12.93) => ({ id, title: { en: title }, lat, lng: 77.62 });
  it('one Google pin per activity with a place; tapping a pin opens that activity', () => {
    const onOpen = vi.fn();
    render(<PostsMap apiKey="k" mapId="m" area={null} onOpen={onOpen} posts={[post('p1', 'Lake clean-up'), post('p2', 'No place', Number.NaN)]} />);
    expect(screen.getAllByTestId('pin')).toHaveLength(1);
    fireEvent.click(screen.getByTitle('Lake clean-up'));
    expect(onOpen).toHaveBeenCalledWith('p1');
  });
  it('numbered pins follow the ranked order, even when matches share one spot (I\'m free now)', () => {
    render(<PostsMap apiKey="k" mapId="m" area="koramangala" numbered onOpen={() => {}} posts={[post('z', 'Best match'), post('a', 'Second'), post('m', 'Third')]} />);
    expect(screen.getByTitle('1. Best match')).toHaveTextContent('1');
    expect(screen.getByTitle('2. Second')).toHaveTextContent('2');
    expect(screen.getByTitle('3. Third')).toHaveTextContent('3');
  });
  it('no key → a notice; the list mode stays the way to browse', () => {
    render(<PostsMap apiKey="" mapId="m" area="jayanagar" posts={[]} onOpen={() => {}} />);
    expect(screen.getByText(i18n.t('feed.map.noKey'))).toBeInTheDocument();
  });
});
