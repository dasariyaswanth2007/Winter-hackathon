import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { PlatformProvider } from './contexts/PlatformContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { ToastContainer } from './components/ui/ToastContainer';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { DonationsPage } from './pages/DonationsPage';
import { InventoryPage } from './pages/InventoryPage';
import { SheltersPage } from './pages/SheltersPage';
import { ShelterRequestsPage } from './pages/ShelterRequestsPage';
import { SmartMatchingPage } from './pages/SmartMatchingPage';
import { VolunteerDashboardPage } from './pages/VolunteerDashboardPage';
import { AvailableTasksPage } from './pages/AvailableTasksPage';
import { DeliveryTrackingPage } from './pages/DeliveryTrackingPage';
import { QrScannerPage } from './pages/QrScannerPage';
import { WinterIntelligencePage } from './pages/WinterIntelligencePage';
import { AiInspectionPage } from './pages/AiInspectionPage';
import { ImpactAnalyticsPage } from './pages/ImpactAnalyticsPage';
import { InteractiveMapPage } from './pages/InteractiveMapPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { UserRole } from './types/domain';

const withDashboardLayout = (
  element: React.ReactNode,
  allowedRoles?: UserRole[]
) => (
  <ProtectedRoute allowedRoles={allowedRoles}>
    <AppLayout>{element}</AppLayout>
  </ProtectedRoute>
);

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <PlatformProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Role-Protected Operational Routes (20 Pages Total) */}
              <Route
                path="/admin"
                element={withDashboardLayout(<AdminDashboardPage />, ['ADMIN'])}
              />
              <Route
                path="/donations"
                element={withDashboardLayout(<DonationsPage />, ['ADMIN', 'CENTRE_STAFF'])}
              />
              <Route
                path="/inventory"
                element={withDashboardLayout(<InventoryPage />, ['ADMIN', 'CENTRE_STAFF'])}
              />
              <Route
                path="/shelters"
                element={withDashboardLayout(<SheltersPage />, [
                  'ADMIN',
                  'SHELTER_COORDINATOR',
                ])}
              />
              <Route
                path="/requests"
                element={withDashboardLayout(<ShelterRequestsPage />, [
                  'ADMIN',
                  'SHELTER_COORDINATOR',
                ])}
              />
              <Route
                path="/matching"
                element={withDashboardLayout(<SmartMatchingPage />, ['ADMIN'])}
              />
              <Route
                path="/volunteer"
                element={withDashboardLayout(<VolunteerDashboardPage />, [
                  'VOLUNTEER',
                  'ADMIN',
                ])}
              />
              <Route
                path="/tasks"
                element={withDashboardLayout(<AvailableTasksPage />, ['VOLUNTEER', 'ADMIN'])}
              />
              <Route
                path="/deliveries"
                element={withDashboardLayout(<DeliveryTrackingPage />)}
              />
              <Route
                path="/qr-scanner"
                element={withDashboardLayout(<QrScannerPage />)}
              />
              <Route
                path="/intelligence"
                element={withDashboardLayout(<WinterIntelligencePage />, [
                  'ADMIN',
                  'SHELTER_COORDINATOR',
                  'CENTRE_STAFF',
                ])}
              />
              <Route
                path="/ai-inspection"
                element={withDashboardLayout(<AiInspectionPage />, [
                  'ADMIN',
                  'CENTRE_STAFF',
                ])}
              />
              <Route
                path="/analytics"
                element={withDashboardLayout(<ImpactAnalyticsPage />, [
                  'ADMIN',
                  'CENTRE_STAFF',
                  'SHELTER_COORDINATOR',
                ])}
              />
              <Route
                path="/map"
                element={withDashboardLayout(<InteractiveMapPage />)}
              />
              <Route
                path="/notifications"
                element={withDashboardLayout(<NotificationsPage />)}
              />
              <Route
                path="/profile"
                element={withDashboardLayout(<ProfilePage />)}
              />
              <Route
                path="/settings"
                element={withDashboardLayout(<SettingsPage />)}
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <ToastContainer />
          </BrowserRouter>
        </AuthProvider>
      </PlatformProvider>
    </ThemeProvider>
  );
};

export default App;

