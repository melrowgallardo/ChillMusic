import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PlayerProvider } from './context/PlayerContext';
import { OfflineProvider } from './context/OfflineContext';
import MainLayout from './components/Layout/MainLayout';
import Home from './pages/Home';
import Search from './pages/Search';
import Explore from './pages/Explore';
import Library from './pages/Library';
import PlaylistDetail from './pages/PlaylistDetail';
import ArtistDetail from './pages/ArtistDetail';
import AlbumDetail from './pages/AlbumDetail';
import Favorites from './pages/Favorites';
import RecentlyPlayed from './pages/RecentlyPlayed';
import Downloads from './pages/Downloads';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Login from './pages/Login';
import Register from './pages/Register';
import { Updates } from './updates/Updates';
import MobileDownload from './pages/MobileDownload';
import { native, platform, standalone } from './runtime';
import { mobileEntry } from './platform';

export const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
};

export const PublicOnlyRoute = () => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  return !isAuthenticated ? <Outlet /> : <Navigate to="/" replace />;
};

function App() {
  const [entry, setEntry] = React.useState(() => {
    let continued = false;
    try { continued = sessionStorage.getItem('chillmusic.web') === '1'; } catch { /* Private browsing */ }
    return mobileEntry(platform, { native, standalone: standalone.matches || navigator.standalone, continued });
  });
  if (entry) {
    const continueWeb = () => {
      try { sessionStorage.setItem('chillmusic.web', '1'); } catch { /* The current view still works. */ }
      setEntry(null);
    };
    return <ThemeProvider><MobileDownload os={entry} onContinue={continueWeb} /></ThemeProvider>;
  }
  return (
    <ThemeProvider>
      <Updates><AuthProvider>
        <PlayerProvider>
          <OfflineProvider>
            <Router>
              <Routes>
                {/* Public Only Guest Routes */}
                <Route element={<PublicOnlyRoute />}>
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                </Route>

                {/* Authenticated Protected App Routes */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/" element={<MainLayout />}>
                    <Route index element={<Home />} />
                    <Route path="search" element={<Search />} />
                    <Route path="explore" element={<Explore />} />
                    <Route path="library" element={<Library />} />
                    <Route path="favorites" element={<Favorites />} />
                    <Route path="recently-played" element={<RecentlyPlayed />} />
                    <Route path="downloads" element={<Downloads />} />
                    <Route path="playlist/:id" element={<PlaylistDetail />} />
                    <Route path="artist/:id" element={<ArtistDetail />} />
                    <Route path="album/:id" element={<AlbumDetail />} />
                    <Route path="profile" element={<Settings />} />
                    <Route path="settings" element={<Settings />} />
                  </Route>
                </Route>

                {/* Catch-all fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Router>
          </OfflineProvider>
        </PlayerProvider>
      </AuthProvider></Updates>
    </ThemeProvider>
  );
}


export default App;
