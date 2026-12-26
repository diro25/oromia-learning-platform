import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { LoginPage } from "./features/auth/loginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { SubjectDetailPage } from "./features/curriculum/SubjectDetailPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { DocumentReaderPage } from "./features/materials/DocumentReaderPage";
import { MaterialsPage } from "./features/materials/MaterialsPage";
import { TutorPage } from "./features/tutor/TutorPage";
import { QuizPlayerPage } from "./features/assessments/QuizPlayerPage";
import { QuizzesPage } from "./features/assessments/QuizzesPage";
import { FlashcardsPage } from "./features/flashcards/FlashcardsPage";
import { LearningPathPage } from "./features/learning-path/LearningPathPage";
import { AnalyticsPage } from "./features/analytics/AnalyticsPage";
import { PlannerPage } from "./features/planner/PlannerPage";
import { I18nProvider, useI18n } from "./i18n/I18nContext";

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  if (loading)
    return <div className="p-8 text-center text-slate-600">{t.loading}</div>;
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/subjects/:subjectId"
              element={
                <ProtectedRoute>
                  <SubjectDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/materials"
              element={
                <ProtectedRoute>
                  <MaterialsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/materials/:id"
              element={
                <ProtectedRoute>
                  <DocumentReaderPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tutor"
              element={
                <ProtectedRoute>
                  <TutorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quizzes"
              element={
                <ProtectedRoute>
                  <QuizzesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quizzes/:id"
              element={
                <ProtectedRoute>
                  <QuizPlayerPage />
                </ProtectedRoute>
              }
            />
            <Route path="/flashcards" element={<ProtectedRoute><FlashcardsPage /></ProtectedRoute>} />
            <Route path="/subjects/:subjectId/path" element={<ProtectedRoute><LearningPathPage /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
            <Route path="/planner" element={<ProtectedRoute><PlannerPage /></ProtectedRoute>} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </I18nProvider>
  );
}
