import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, homePathForRole } from './context/AuthContext';
import { PortalLayout } from './components/PortalLayout';
import { LoadingState } from './components/UI';
import { LandingPage } from './pages/LandingPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { MarketPricesPage } from './pages/MarketPricesPage';
import { RequestsPage } from './pages/RequestsPage';
import { MessagesPage } from './pages/MessagesPage';

import { FarmerDashboard } from './pages/farmer/FarmerDashboard';
import { FarmerProfile } from './pages/farmer/FarmerProfile';
import { FarmerCrops } from './pages/farmer/FarmerCrops';
import { FindBuyers } from './pages/farmer/FindBuyers';
import { FarmerSaved } from './pages/farmer/FarmerSaved';

import { BuyerDashboard } from './pages/buyer/BuyerDashboard';
import { BuyerProfile } from './pages/buyer/BuyerProfile';
import { FindFarmers } from './pages/buyer/FindFarmers';
import { BuyerRequirements } from './pages/buyer/BuyerRequirements';
import { BuyerSaved } from './pages/buyer/BuyerSaved';

import type { UserRole } from './types';

function RoleGuard({ role, children }: { role: UserRole; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f8f4]">
        <LoadingState label="Checking your account..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homePathForRole(user.role)} replace />;
  return <>{children}</>;
}

function PublicAuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f8f4]">
        <LoadingState label="Loading Farm Market Connect..." />
      </div>
    );
  }
  if (user) return <Navigate to={homePathForRole(user.role)} replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/login"
            element={
              <PublicAuthGuard>
                <LoginPage />
              </PublicAuthGuard>
            }
          />
          <Route
            path="/register"
            element={
              <PublicAuthGuard>
                <RegisterPage />
              </PublicAuthGuard>
            }
          />

          {/* Farmer Portal (strictly farmer-only) */}
          <Route
            path="/farmer"
            element={
              <RoleGuard role="farmer">
                <PortalLayout />
              </RoleGuard>
            }
          >
            <Route index element={<Navigate to="/farmer/dashboard" replace />} />
            <Route path="dashboard" element={<FarmerDashboard />} />
            <Route path="profile" element={<FarmerProfile />} />
            <Route path="crops" element={<FarmerCrops />} />
            <Route path="find-buyers" element={<FindBuyers />} />
            <Route path="market-prices" element={<MarketPricesPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="saved" element={<FarmerSaved />} />
          </Route>

          {/* Buyer Portal (strictly buyer-only) */}
          <Route
            path="/buyer"
            element={
              <RoleGuard role="buyer">
                <PortalLayout />
              </RoleGuard>
            }
          >
            <Route index element={<Navigate to="/buyer/dashboard" replace />} />
            <Route path="dashboard" element={<BuyerDashboard />} />
            <Route path="profile" element={<BuyerProfile />} />
            <Route path="find-farmers" element={<FindFarmers />} />
            <Route path="requirements" element={<BuyerRequirements />} />
            <Route path="market-prices" element={<MarketPricesPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="saved" element={<BuyerSaved />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
