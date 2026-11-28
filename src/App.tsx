import React, { useState, useEffect } from 'react';
import { TabType, DeceasedRecord, ThemeMode } from './types';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { RecordsSearch } from './components/RecordsSearch';
import { FavoritesView } from './components/FavoritesView';
import { RecordDetailModal } from './components/RecordDetailModal';
import { CemeteryMap } from './components/CemeteryMap';
import { TombstoneScanner } from './components/TombstoneScanner';
import { OfflineScansQueue } from './components/OfflineScansQueue';
import { SettingsModal } from './components/SettingsModal';
import { AuthScreen } from './components/AuthScreen';
import { getServerUrl, checkServerHealth, setServerUrl, syncCurrentUserProfile } from './services/api';
import { getOfflineScans } from './services/offlineQueue';

const STORAGE_KEY_AUTH_USER = 'tombfinder_current_user';
const STORAGE_KEY_HAS_SKIPPED = 'tombfinder_has_skipped_auth';

export function App() {
  // Navigation: landing page is the 'search' section as requested
  const [activeTab, setActiveTab] = useState<TabType>('search');
  const [serverUrl, setServerUrlState] = useState(getServerUrl());
  const [isOnline, setIsOnline] = useState(false);
  const [latencyMs, setLatencyMs] = useState(0);

  // Authenticated user session state
  const [currentUser, setCurrentUser] = useState<any | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_AUTH_USER);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Track if user pressed "Skip" to browse directly
  const [hasSkippedAuth, setHasSkippedAuth] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_HAS_SKIPPED) === 'true';
    } catch {
      return false;
    }
  });

  // Explicit control to show auth screen even if previously skipped
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  // Role-Based Navigation: Guest Mode (isGuest = true) vs Authenticated Mode
  const isGuest = !currentUser;

  // Enforce route protection: strictly reset to 'search' if guest attempts to access Map/Upload/Queue
  useEffect(() => {
    if (isGuest && (activeTab === 'map' || activeTab === 'scan' || activeTab === 'queue')) {
      setActiveTab('search');
    }
  }, [isGuest, activeTab]);

  // Theme state
  const [theme, setTheme] = useState<ThemeMode>(() => {
    return (localStorage.getItem('tombfinder_mobile_theme') as ThemeMode) || 'system';
  });

  // Memorial & Map navigation states
  const [selectedRecord, setSelectedRecord] = useState<DeceasedRecord | null>(null);
  const [focusedMarkerOnMap, setFocusedMarkerOnMap] = useState<string | null>(null);
  const [navigationTarget, setNavigationTarget] = useState<DeceasedRecord | null>(null);
  const [pendingQueueCount, setPendingQueueCount] = useState(0);

  // Favorites state
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('tombfinder_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const toggleFavorite = (id: number) => {
    setFavoriteIds(prev => {
      const next = prev.includes(id) ? prev.filter(fId => fId !== id) : [...prev, id];
      localStorage.setItem('tombfinder_favorites', JSON.stringify(next));
      return next;
    });
  };

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Apply theme to document root
  useEffect(() => {
    const applyTheme = () => {
      const isDark =
        theme === 'dark' ||
        (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', isDark);
    };

    applyTheme();

    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyTheme();
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
  }, [theme]);

  const handleThemeChange = (newTheme: ThemeMode) => {
    setTheme(newTheme);
    localStorage.setItem('tombfinder_mobile_theme', newTheme);
  };

  // Ping server health & sync Websystem account profile (including avatar_url)
  const pingServer = async () => {
    const res = await checkServerHealth();
    setIsOnline(res.ok);
    setLatencyMs(res.latencyMs);
    setServerUrlState(getServerUrl());
    if (res.ok) {
      setCurrentUser((prev: any) => {
        if (!prev) return prev;
        syncCurrentUserProfile(prev).then(synced => {
          if (synced && (synced.avatar_url !== prev.avatar_url || synced.name !== prev.name || synced.role !== prev.role)) {
            setCurrentUser(synced);
            localStorage.setItem(STORAGE_KEY_AUTH_USER, JSON.stringify(synced));
          }
        });
        return prev;
      });
    }
  };

  const updateQueueCount = () => {
    setPendingQueueCount(getOfflineScans().length);
  };

  useEffect(() => {
    pingServer();
    updateQueueCount();

    // Force prompt permissions on startup for Camera and GPS Location
    const initPermissions = async () => {
      try {
        const { Camera } = await import('@capacitor/camera');
        const cam = await Camera.checkPermissions();
        if (cam.camera !== 'granted') {
          await Camera.requestPermissions({ permissions: ['camera', 'photos'] });
        }
      } catch (err) {
        console.warn('Camera permission check:', err);
      }
      try {
        const { Geolocation } = await import('@capacitor/geolocation');
        const geo = await Geolocation.checkPermissions();
        if (geo.location !== 'granted') {
          await Geolocation.requestPermissions({ permissions: ['location'] });
        }
      } catch (err) {
        console.warn('Geolocation permission check:', err);
      }
    };
    initPermissions();

    const interval = setInterval(() => {
      pingServer();
      updateQueueCount();
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  // Auth Handlers with safe stack resets
  const handleAuthenticated = (user: any) => {
    setCurrentUser(user);
    localStorage.setItem(STORAGE_KEY_AUTH_USER, JSON.stringify(user));
    setShowAuthModal(false);
    // Proceed directly to landing page (search section) and reset navigation stack
    setActiveTab('search');
  };

  const handleSkipAuth = () => {
    setHasSkippedAuth(true);
    localStorage.setItem(STORAGE_KEY_HAS_SKIPPED, 'true');
    setShowAuthModal(false);
    // Proceed to the landing page which is the search section
    setActiveTab('search');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem(STORAGE_KEY_AUTH_USER);
    setHasSkippedAuth(false);
    localStorage.removeItem(STORAGE_KEY_HAS_SKIPPED);
    setShowAuthModal(false);
    // Cleanly reset tab to prevent out-of-bounds tab index
    setActiveTab('search');
  };

  const handleViewRecordOnMap = (record: DeceasedRecord) => {
    if (isGuest) {
      setShowAuthModal(true);
      return;
    }
    setNavigationTarget(record);
    setFocusedMarkerOnMap(String(record.id));
    setActiveTab('map');
  };

  // If user is not authenticated and hasn't clicked Skip, or if explicit auth modal requested:
  const isAuthScreenVisible = (!currentUser && !hasSkippedAuth) || showAuthModal;

  if (isAuthScreenVisible) {
    return (
      <AuthScreen
        onAuthenticated={handleAuthenticated}
        onSkip={handleSkipAuth}
        serverUrl={serverUrl}
        isOnline={isOnline}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#18181b] text-slate-800 dark:text-[#ebebeb] flex flex-col font-sans selection:bg-blue-600 selection:text-white transition-colors duration-150">
      {/* Top App Header */}
      <Header
        currentUser={currentUser}
        onOpenAuth={() => setShowAuthModal(true)}
        onLogout={handleLogout}
        serverUrl={serverUrl}
        isOnline={isOnline}
        latencyMs={latencyMs}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Main Screen Content */}
      <main className="flex-1 overflow-x-hidden">
        <div key={activeTab} className="animate-ios-view">
          {/* Tab 1: Search Bar / Records Section (Public App Design with Looping Quotes) */}
          {activeTab === 'search' && (
            <RecordsSearch
              onSelectRecord={setSelectedRecord}
              onFocusMarkerOnMap={markerId => {
                if (isGuest) {
                  setShowAuthModal(true);
                } else {
                  setFocusedMarkerOnMap(markerId);
                  setActiveTab('map');
                }
              }}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          )}

          {/* Tab 2: Interactive Cemetery Map (Authenticated Mode Only) */}
          {activeTab === 'map' && !isGuest && (
            <CemeteryMap
              focusedPlotNumber={focusedMarkerOnMap}
              targetRecord={navigationTarget}
              onBack={() => {
                setActiveTab('search');
                setNavigationTarget(null);
              }}
            />
          )}

          {/* Tab 3: Upload Image / Scanner (Staff Layout - Authenticated Mode Only) */}
          {activeTab === 'scan' && !isGuest && (
            <TombstoneScanner
              onScanPublished={() => {
                updateQueueCount();
              }}
              onSaveToQueue={() => {
                updateQueueCount();
              }}
              pendingQueueCount={pendingQueueCount}
            />
          )}

          {/* Tab 4: Favorite Section (Always Available) */}
          {activeTab === 'favorites' && (
            <FavoritesView
              favoriteIds={favoriteIds}
              onSelectRecord={setSelectedRecord}
              onToggleFavorite={toggleFavorite}
              onBrowseRecords={() => setActiveTab('search')}
            />
          )}

          {/* Tab 5: Offline Scans Queue (Authenticated Mode Only) */}
          {activeTab === 'queue' && !isGuest && (
            <OfflineScansQueue
              onQueueUpdated={updateQueueCount}
            />
          )}
        </div>
      </main>

      {/* Role-Based Bottom Navigation Bar: 2 Tabs for Guest, 5 Tabs for Authenticated */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        pendingQueueCount={pendingQueueCount}
        isGuest={isGuest}
      />

      {/* Record Memorial Detail Modal */}
      <RecordDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onViewOnMap={handleViewRecordOnMap}
        isFavorite={selectedRecord ? favoriteIds.includes(selectedRecord.id) : false}
        onToggleFavorite={toggleFavorite}
        isGuest={isGuest}
        onRequireAuth={() => setShowAuthModal(true)}
      />

      {/* Theme, Server & Account Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        theme={theme}
        onChangeTheme={handleThemeChange}
        currentServerUrl={serverUrl}
        isOnline={isOnline}
        latencyMs={latencyMs}
        currentUser={currentUser}
        onLogout={handleLogout}
        onSaveServerUrl={url => {
          setServerUrl(url);
          setServerUrlState(url);
          setTimeout(() => {
            pingServer();
          }, 100);
        }}
      />
    </div>
  );
}

export default App;
