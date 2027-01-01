import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { ArchivePage } from './pages/ArchivePage';
import { CalendarPage } from './pages/CalendarPage';
import { DailyDiaryPage } from './pages/DailyDiaryPage';
import { DashboardPage } from './pages/DashboardPage';
import { DreamsPage } from './pages/DreamsPage';
import { LoginPage } from './pages/LoginPage';
import { OnThisDayPage } from './pages/OnThisDayPage';
import { ScrapbookPage } from './pages/ScrapbookPage';
import { SettingsPage } from './pages/SettingsPage';
import { WrappedPage } from './pages/WrappedPage';

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center text-[#765747]">
      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
      <span className="font-serif text-xl">Opening Lytra&apos;s Diary...</span>
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { owner, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!owner) return <Navigate to="/login" replace />;
  return <AppLayout>{children}</AppLayout>;
}

function PublicOnlyLogin() {
  const { owner, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (owner) return <Navigate to="/" replace />;
  return <LoginPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<PublicOnlyLogin />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/diary"
            element={
              <ProtectedRoute>
                <DailyDiaryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dreams"
            element={
              <ProtectedRoute>
                <DreamsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/scrapbook"
            element={
              <ProtectedRoute>
                <ScrapbookPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/calendar"
            element={
              <ProtectedRoute>
                <CalendarPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/archive"
            element={
              <ProtectedRoute>
                <ArchivePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wrapped"
            element={
              <ProtectedRoute>
                <WrappedPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/on-this-day"
            element={
              <ProtectedRoute>
                <OnThisDayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
