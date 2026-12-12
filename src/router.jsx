import { createBrowserRouter, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './hooks/useAuth.jsx';
import { Spinner } from './components/ui.jsx';
import Landing from './pages/public/Landing.jsx';
import TrackRequest from './pages/public/TrackRequest.jsx';
import CheckIn from './pages/public/CheckIn.jsx';
import PhoneLogin from './pages/auth/PhoneLogin.jsx';
import Feed from './pages/volunteer/Feed.jsx';
import FreeNow from './pages/volunteer/FreeNow.jsx';
import PostDetail from './pages/volunteer/PostDetail.jsx';
import MyClaims from './pages/volunteer/MyClaims.jsx';
import Passport from './pages/volunteer/Passport.jsx';
import Profile from './pages/volunteer/Profile.jsx';
import Dashboard from './pages/ngo/Dashboard.jsx';
import Requests from './pages/ngo/Requests.jsx';
import NewPost from './pages/ngo/NewPost.jsx';
import ShowQr from './pages/ngo/ShowQr.jsx';
import PostAttendance from './pages/ngo/PostAttendance.jsx';
import Impact from './pages/ngo/Impact.jsx';
import Onboarding from './pages/ngo/Onboarding.jsx';
import CommunityIntelligence from './pages/ngo/CommunityIntelligence.jsx';
import NgoReview from './pages/admin/NgoReview.jsx';
import NgoDetail from './pages/admin/NgoDetail.jsx';

import { homeFor } from './lib/roles.js';

/** Route guard: signed in, and (optionally) one of `roles`. */
export function RequireRole({ roles, children }) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (roles && !roles.includes(profile.role)) return <Navigate to={homeFor(profile.role)} replace />;
  return children;
}

const guard = (el, roles) => <RequireRole roles={roles}>{el}</RequireRole>;
const VOL = ['volunteer'];
const NGO = ['ngo_staff'];

export const routes = [
  { path: '/', element: <Landing /> },
  { path: '/login', element: <PhoneLogin /> },
  { path: '/track/:token', element: <TrackRequest /> },
  { path: '/checkin', element: guard(<CheckIn />) },
  { path: '/explore', element: guard(<Feed />, VOL) },
  { path: '/free-now', element: guard(<FreeNow />, VOL) },
  { path: '/post/:id', element: guard(<PostDetail />) },
  { path: '/me/activities', element: guard(<MyClaims />, VOL) },
  { path: '/me/passport', element: guard(<Passport />, VOL) },
  { path: '/me/profile', element: guard(<Profile />) },
  { path: '/ngo', element: guard(<Dashboard />, NGO) },
  { path: '/ngo/requests', element: guard(<Requests />, NGO) },
  { path: '/ngo/new-post', element: guard(<NewPost />, NGO) },
  { path: '/ngo/post/:id/edit', element: guard(<NewPost />, NGO) },
  { path: '/ngo/post/:id/qr', element: guard(<ShowQr />, NGO) },
  { path: '/ngo/post/:id/attendance', element: guard(<PostAttendance />, NGO) },
  { path: '/ngo/impact', element: guard(<Impact />, NGO) },
  { path: '/ngo/community', element: guard(<CommunityIntelligence />, ['ngo_staff', 'admin']) },
  { path: '/ngo/onboarding', element: guard(<Onboarding />) },
  { path: '/admin/ngos', element: guard(<NgoReview />, ['admin']) },
  { path: '/admin/ngos/:id', element: guard(<NgoDetail />, ['admin']) },
  { path: '*', element: <Navigate to="/" replace /> },
];

export const router = createBrowserRouter(routes);
