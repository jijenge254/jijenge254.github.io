import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { JijengeIntroLoader } from './components/layout/JijengeIntroLoader';
import { HomePage } from './pages/HomePage';
import { MarketplacePage } from './pages/MarketplacePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { StorefrontPage } from './pages/StorefrontPage';
import { ProfessionalsPage } from './pages/ProfessionalsPage';
import { ProfessionalDetailPage } from './pages/ProfessionalDetailPage';
import { EquipmentPage } from './pages/EquipmentPage';
import { JobsPage } from './pages/JobsPage';
import { QuotesPage, RequestQuotePage } from './pages/QuotesPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { EducationPage } from './pages/EducationPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { RegisterOnboardingPage, SignInPage } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { AdminPortalPage } from './pages/AdminPortalPage';
import { LegalPoliciesPage } from './pages/LegalPoliciesPage';

const INTRO_SEEN_KEY = 'jijenge_intro_seen';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppShell() {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isAutostartBypass = new URLSearchParams(window.location.search).get('autostart') === '1';
    const hasSeen = window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1';
    return window.location.pathname === '/' && !isAutostartBypass && !hasSeen;
  });

  useEffect(() => {
    if (searchParams.get('autostart') === '1' && showIntro) {
      setShowIntro(false);
    }
  }, [searchParams, showIntro]);

  useEffect(() => {
    if (pathname !== '/' && showIntro) {
      setShowIntro(false);
    }
  }, [pathname, showIntro]);

  const handleIntroComplete = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
    setShowIntro(false);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#202B28]">
      <JijengeIntroLoader visible={showIntro} onComplete={handleIntroComplete} />
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/businesses/:slug" element={<StorefrontPage />} />
          <Route path="/professionals" element={<ProfessionalsPage />} />
          <Route path="/professionals/:slug" element={<ProfessionalDetailPage />} />
          <Route path="/equipment" element={<EquipmentPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/quotes" element={<QuotesPage />} />
          <Route path="/request-quote" element={<RequestQuotePage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/education" element={<EducationPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/auth/sign-in" element={<SignInPage />} />
          <Route path="/auth/register" element={<RegisterOnboardingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/jijenge/buyer" element={<DashboardPage enforcedPortalRole="buyer" />} />
          <Route path="/jijenge/supplier" element={<DashboardPage enforcedPortalRole="supplier" />} />
          <Route path="/jijenge/supplier/:businessId" element={<DashboardPage enforcedPortalRole="supplier" />} />
          <Route path="/jijenge/pro" element={<DashboardPage enforcedPortalRole="professional" />} />
          <Route path="/jijenge/partner" element={<DashboardPage enforcedPortalRole="service_partner" />} />
          <Route path="/jijenge/admin" element={<AdminPortalPage />} />
          <Route path="/admin" element={<Navigate to="/" replace />} />
          <Route path="/legal" element={<LegalPoliciesPage />} />
          <Route path="/terms" element={<LegalPoliciesPage />} />
          <Route path="/privacy" element={<LegalPoliciesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer onReplayIntro={() => setShowIntro(true)} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}
