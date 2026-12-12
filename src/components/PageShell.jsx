import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Compass, Sparkles, ListChecks, Award, LayoutDashboard, Inbox, CirclePlus, ChartColumn, ArrowLeft } from 'lucide-react';
import LanguageToggle from './LanguageToggle.jsx';
import { Logo } from './ui.jsx';
import NotificationBanner from './NotificationBanner.jsx';
import CheckoutPrompt from './CheckoutPrompt.jsx';
import ResultPrompt from './ResultPrompt.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { useNotifications } from '../hooks/useFirestore.js';
import { useCall } from '../hooks/useCall.js';

const NAV = {
  volunteer: [['/explore', 'nav.explore', Compass], ['/free-now', 'nav.freeNow', Sparkles], ['/me/activities', 'nav.activities', ListChecks], ['/me/passport', 'nav.passport', Award]],
  ngo_staff: [['/ngo', 'nav.dashboard', LayoutDashboard], ['/ngo/requests', 'nav.requests', Inbox], ['/ngo/new-post', 'nav.newPost', CirclePlus], ['/ngo/impact', 'nav.impact', ChartColumn]],
};

/** App shell: header with logo + language toggle, page title, role-based bottom nav. */
export default function PageShell({ title, back, actions, children, wide = false }) {
  const { t } = useTranslation();
  const { profile } = useAuth() ?? {};
  const nav = NAV[profile?.role];
  const { data: notes } = useNotifications(profile?.id);
  const [markRead, { pending }] = useCall('markNotificationsRead');
  return (
    <div className={`min-h-dvh ${nav ? 'pb-24' : 'pb-8'}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">{t('common.skip')}</a>
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className={`mx-auto flex h-16 items-center justify-between gap-3 px-4 ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
          <Link to={profile ? (profile.role === 'ngo_staff' ? '/ngo' : profile.role === 'admin' ? '/admin/ngos' : '/explore') : '/'} className="flex min-h-11 items-center gap-2">
            <Logo />
            <span className="font-display text-lg font-bold leading-tight text-navy">{t('app.name')}</span>
          </Link>
          <div className="flex items-center gap-2">
            {profile && (
              <Link to="/me/profile" className="hidden min-h-11 items-center rounded-full px-3 text-sm font-bold text-navy hover:bg-card sm:flex">
                {profile.displayName || t('nav.profile')}
              </Link>
            )}
            <LanguageToggle />
          </div>
        </div>
      </header>
      <main id="main" className={`mx-auto px-4 pt-5 ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
        {(title || back) && (
          <div className="mb-5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              {back && (
                <Link to={back} aria-label={t('common.back')} className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-navy hover:bg-card">
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                </Link>
              )}
              {title && <h1 className="pt-1.5 text-2xl font-bold sm:text-3xl">{title}</h1>}
            </div>
            {actions}
          </div>
        )}
        <NotificationBanner items={notes} onDismiss={() => markRead({})} pending={pending} />
        {profile?.role === 'ngo_staff' && profile.ngoId && <CheckoutPrompt ngoId={profile.ngoId} />}
        {profile?.role === 'volunteer' && <ResultPrompt uid={profile.id} />}
        {children}
      </main>
      {nav && (
        <nav aria-label={t('nav.label')} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
          <ul className="mx-auto grid max-w-3xl grid-cols-4">
            {nav.map(([to, key, Icon]) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end
                  className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-center text-xs font-bold transition-colors ${isActive ? 'text-blue' : 'text-muted hover:text-navy'}`}
                >
                  {({ isActive }) => (
                    <>
                      <span className={`flex h-7 w-12 items-center justify-center rounded-full ${isActive ? 'bg-blue-50' : ''}`}>
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="leading-tight">{t(key)}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
