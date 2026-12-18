import { Refine, Authenticated } from '@refinedev/core';
import { lazy } from 'react';
import { RouteLoadingBoundary } from './components/ui/RouteLoadingBoundary';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { accessPath } from './lib/access-path';
import { dataProvider } from './providers/dataProvider';
import { authProvider } from './providers/authProvider';
import { portalQueryClient } from './lib/query-client';
import { GlobalNetworkIndicator } from './components/ui/GlobalNetworkIndicator';
import { PublicLayout } from './pages/public/PublicLayout';
import { HomePage } from './pages/public/HomePage';
const LoginPage = lazy(() => import('./pages/public/LoginPage').then(m => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/public/RegisterPage').then(m => ({ default: m.RegisterPage })));
const OnboardingPage = lazy(() => import('./pages/public/OnboardingPage').then(m => ({ default: m.OnboardingPage })));
const ProgramsPage = lazy(() => import('./pages/public/ProgramsPage').then(m => ({ default: m.ProgramsPage })));
const ProgramDetailPage = lazy(() => import('./pages/public/ProgramDetailPage').then(m => ({ default: m.ProgramDetailPage })));
const LessonDetailPage = lazy(() => import('./pages/public/LessonDetailPage').then(module => ({ default: module.LessonDetailPage })));
const SchedulesPage = lazy(() => import('./pages/public/SchedulesPage').then(m => ({ default: m.SchedulesPage })));
const VenuesPage = lazy(() => import('./pages/public/VenuesPage').then(m => ({ default: m.VenuesPage })));
const VenueDetailPage = lazy(() => import('./pages/public/VenueDetailPage').then(m => ({ default: m.VenueDetailPage })));
const SpeakerProfilePage = lazy(() => import('./pages/public/SpeakerProfilePage').then(m => ({ default: m.SpeakerProfilePage })));
const PrivacyPolicyPage = lazy(() => import('./pages/public/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const TermsPage = lazy(() => import('./pages/public/TermsPage').then(m => ({ default: m.TermsPage })));

import { ParticipantLayout } from './pages/participant/ParticipantLayout';
const DashboardPage = lazy(() => import('./pages/participant/DashboardPage').then(m => ({ default: m.DashboardPage })));
const SavedItemsPage = lazy(() => import('./pages/participant/SavedItemsPage').then(m => ({ default: m.SavedItemsPage })));
const MyProgramsPage = lazy(() => import('./pages/participant/MyProgramsPage').then(m => ({ default: m.MyProgramsPage })));
const ParticipantProgramDetailPage = lazy(() => import('./pages/participant/ParticipantProgramDetailPage').then(m => ({ default: m.ParticipantProgramDetailPage })));
const ProgressPage = lazy(() => import('./pages/participant/ProgressPage').then(m => ({ default: m.ProgressPage })));
const ParticipantSchedulePage = lazy(() => import('./pages/participant/ParticipantSchedulePage').then(m => ({ default: m.ParticipantSchedulePage })));
const ProfilePage = lazy(() => import('./pages/participant/ProfilePage').then(m => ({ default: m.ProfilePage })));
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminAccessGuard } from './components/ui/AdminAccessGuard';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
const AdminProgramsPage = lazy(() => import('./pages/admin/AdminProgramsPage').then(module => ({ default: module.AdminProgramsPage })));
import { AdminKajianLayout } from './pages/admin/AdminKajianLayout';
const AdminProgramDetailPage = lazy(() => import('./pages/admin/AdminProgramDetailPage').then(m => ({ default: m.AdminProgramDetailPage })));
const AdminProgramSetupPage = lazy(() => import('./pages/admin/AdminProgramSetupPage').then(module => ({ default: module.AdminProgramSetupPage })));
const AdminProgramReferencesPage = lazy(() => import('./pages/admin/AdminProgramReferencesPage').then(module => ({ default: module.AdminProgramReferencesPage })));
const AdminProgramRevisionsPage = lazy(() => import('./pages/admin/AdminProgramRevisionsPage').then(module => ({ default: module.AdminProgramRevisionsPage })));
const ParticipantQuizPage = lazy(() => import('./pages/participant/ParticipantQuizPage').then(module => ({ default: module.ParticipantQuizPage })));
const AdminCurriculumPage = lazy(() => import('./pages/admin/AdminCurriculumPage').then(module => ({ default: module.AdminCurriculumPage })));
const AdminParticipantsPage = lazy(() => import('./pages/admin/AdminParticipantsPage').then(m => ({ default: m.AdminParticipantsPage })));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage').then(module => ({ default: module.AdminUsersPage })));
const AdminVenuesPage = lazy(() => import('./pages/admin/AdminVenuesPage').then(module => ({ default: module.AdminVenuesPage })));
const AdminSchedulesPage = lazy(() => import('./pages/admin/AdminSchedulesPage').then(module => ({ default: module.AdminSchedulesPage })));
const AdminLessonsPage = lazy(() => import('./pages/admin/AdminLessonsPage').then(module => ({ default: module.AdminLessonsPage })));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage').then(m => ({ default: m.AdminSettingsPage })));
const AdminAnnouncementsPage = lazy(() => import('./pages/admin/AdminAnnouncementsPage').then(m => ({ default: m.AdminAnnouncementsPage })));
import { NotFoundPage } from './pages/NotFoundPage';
import { AuthCompletePage } from './pages/public/AuthCompletePage';

const portalDataProvider = dataProvider();

function SignInRedirect() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={accessPath('/login', pathname + search + hash)} replace />;
}

export function App() {
  return (
    <BrowserRouter>
      <Refine 
        dataProvider={portalDataProvider}
        authProvider={authProvider}
        options={{ reactQuery: { clientConfig: portalQueryClient } }}
        resources={[
          {
            name: 'announcements',
            list: '/admin/announcements',
          },
          // resources lain bisa didefinisikan jika diperlukan
        ]}
      >
        <RouteLoadingBoundary><Routes>
          {/* Public Portal Routes */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/auth/complete" element={<AuthCompletePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/onboarding" element={<Authenticated key="onboarding" fallback={<SignInRedirect />}><OnboardingPage /></Authenticated>} />
            <Route path="/programs" element={<ProgramsPage />} />
            <Route path="/programs/:id" element={<ProgramDetailPage />} />
            <Route path="/lessons/:id" element={<LessonDetailPage />} />
            <Route path="/lesson/:id" element={<LessonDetailPage />} />
            <Route path="/schedules" element={<SchedulesPage />} />
            <Route path="/venues" element={<VenuesPage />} />
            <Route path="/venues/:id" element={<VenueDetailPage />} />
            <Route path="/speaker" element={<SpeakerProfilePage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
          </Route>

          {/* Participant Protected Routes */}
          <Route element={
            <Authenticated key="participant" fallback={<SignInRedirect />}>
              <ParticipantLayout />
            </Authenticated>
          }>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/belajar" element={<MyProgramsPage />} />
            <Route path="/belajar/katalog" element={<ProgramsPage />} />
            <Route path="/belajar/katalog/:id" element={<ProgramDetailPage />} />
            <Route path="/belajar/program/:id" element={<ParticipantProgramDetailPage />} />
            <Route path="/belajar/progres" element={<ProgressPage />} />
            <Route path="/belajar/kuis/:id" element={<ParticipantQuizPage />} />
            <Route path="/belajar/jadwal" element={<ParticipantSchedulePage />} />
            <Route path="/belajar/lokasi" element={<VenuesPage />} />
            <Route path="/belajar/lokasi/:id" element={<VenueDetailPage />} />
            <Route path="/belajar/lesson/:id" element={<LessonDetailPage />} />
            <Route path="/belajar/lessons/:id" element={<LessonDetailPage />} />
            <Route path="/tersimpan" element={<SavedItemsPage />} />
            <Route path="/akun" element={<ProfilePage />} />
          </Route>

          {/* Admin Protected Routes */}
          <Route element={
            <Authenticated key="admin" fallback={<SignInRedirect />}>
              <AdminAccessGuard><AdminLayout /></AdminAccessGuard>
            </Authenticated>
          }>
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/programs" element={<AdminProgramsPage />} />
            <Route path="/admin/programs/:id" element={<AdminKajianLayout />}>
              <Route index element={<AdminProgramDetailPage />} />
              <Route path="curriculum" element={<AdminCurriculumPage />} />
              <Route path="setup" element={<AdminProgramSetupPage />} />
              <Route path="references" element={<AdminProgramReferencesPage />} />
              <Route path="revisions" element={<AdminProgramRevisionsPage />} />
              <Route path="participants" element={<AdminParticipantsPage />} />
            </Route>
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/venues" element={<AdminVenuesPage />} />
            <Route path="/admin/schedules" element={<AdminSchedulesPage />} />
            <Route path="/admin/lessons" element={<AdminLessonsPage />} />
            <Route path="/admin/announcements" element={<AdminAnnouncementsPage />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />
          </Route>

          {/* 404 Route */}
          <Route element={<PublicLayout />}>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes></RouteLoadingBoundary>
        <GlobalNetworkIndicator />
      </Refine>
    </BrowserRouter>
  );
}

export default App;
