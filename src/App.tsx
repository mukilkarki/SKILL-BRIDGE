import React, { useEffect } from 'react';
import { AuthRouterProvider, useAuthRouter } from './context/AuthContext.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage, RegisterPage } from './pages/AuthPages.tsx';
import { PrivacyPage, TermsPage } from './pages/LegalPages.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { CareersPage } from './pages/CareersPage.tsx';
import { AssessmentPage } from './pages/AssessmentPage.tsx';
import { GapAnalysisPage } from './pages/GapAnalysisPage.tsx';
import { RoadmapPage } from './pages/RoadmapPage.tsx';
import { ResourcesPage } from './pages/ResourcesPage.tsx';
import { ProjectsPage } from './pages/ProjectsPage.tsx';
import { ProgressPage } from './pages/ProgressPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { AgentHubPage } from './pages/AgentHubPage.tsx';

const PROTECTED_ROUTES = new Set([
  '/onboarding',
  '/dashboard',
  '/profile',
  '/careers',
  '/assessment',
  '/gap-analysis',
  '/roadmap',
  '/resources',
  '/projects',
  '/progress',
  '/agents',
  '/settings',
]);

const AppRouter: React.FC = () => {
  const { currentPath, isAuthenticated, navigate } = useAuthRouter();

  const normalizedPath = currentPath.replace(/\/+$/, '') || '/';
  const isProtected = PROTECTED_ROUTES.has(normalizedPath);

  useEffect(() => {
    if (isProtected && !isAuthenticated) {
      navigate('/login', true);
    }
  }, [isProtected, isAuthenticated, navigate]);

  if (isProtected && !isAuthenticated) {
    return <LoginPage />;
  }

  switch (normalizedPath) {
    case '/':
      return <LandingPage />;
    case '/login':
      return <LoginPage />;
    case '/register':
      return <RegisterPage />;
    case '/privacy':
      return <PrivacyPage />;
    case '/terms':
      return <TermsPage />;
    case '/onboarding':
      return <OnboardingPage />;
    case '/dashboard':
      return <DashboardPage />;
    case '/profile':
      return <ProfilePage />;
    case '/careers':
      return <CareersPage />;
    case '/assessment':
      return <AssessmentPage />;
    case '/gap-analysis':
      return <GapAnalysisPage />;
    case '/roadmap':
      return <RoadmapPage />;
    case '/resources':
      return <ResourcesPage />;
    case '/projects':
      return <ProjectsPage />;
    case '/progress':
      return <ProgressPage />;
    case '/agents':
      return <AgentHubPage />;
    case '/settings':
      return <SettingsPage />;
    default:
      return <LandingPage />;
  }
};

export default function App() {
  return (
    <AuthRouterProvider>
      <AppRouter />
    </AuthRouterProvider>
  );
}
