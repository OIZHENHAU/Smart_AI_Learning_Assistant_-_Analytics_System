import React from 'react'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom'
import LoginPage from './pages/Auth/LoginPage';
import RegisterPage from './pages/Auth/RegisterPage';
import ProfilePage from './pages/Profile/ProfilePage';
import NotFoundPage from './pages/NotFoundPage';
import ProtectedRoute from './components/auth/ProtectedRoute';
import DashboardPage from './pages/Dashboard/DashboardPage';
import DocumentDetailPage from './pages/Documents/DocumentDetailPage';
import DocumentListPage from './pages/Documents/DocumentListPage';
import FlashcardsListPage from './pages/Flashcards/FlashcardsListPage';
import FlashcardsPage from './pages/Flashcards/FlashcardsPage';
import QuizTakePage from './pages/Quizzes/QuizTakePage';
import QuizResultPage from './pages/Quizzes/QuizResultPage';
import ProgressPage from './pages/Progress/ProgressPage';
import { useAuth } from "../src/context/AuthContext"
import AchievementListPage from './pages/Achievements/AchievementListPage';
import AllFeaturesPage from './pages/Achievements/AllFeaturesPage';
import QuizListPage from './pages/Quizzes/QuizListPage';
import FillInBlankListPage from './pages/FillInBlank/FillInBlankListPage';
import FillInBlankTakePage from './pages/FillInBlank/FillInBlankTakePage';
import FillInBlankResultPage from './pages/FillInBlank/FillInBlankResultPage';
import SchedulingPage from './pages/Scheduling/SchedulingPage';
import UserManagementPage from './pages/Admin/UserManagementPage';
import SettingsPage from './pages/Admin/SettingsPage';
import ForgotPasswordPage from './pages/Auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/Auth/ResetPasswordPage';


const App = () => {
    const { isAuthenticate, loading } = useAuth();

    if (loading) {
        return (
            <div className='flex items-center justify-center h-screen'>
                <p>Loading....</p>
            </div>
        );
    }

    return (
        <Router>
            <Routes>
                <Route path="/" element={isAuthenticate ? <Navigate to="/dashboard" replace/> : <Navigate to="/login" replace/>}/>

                <Route path="/login" element={<LoginPage />}/>
                <Route path="/register" element={<RegisterPage />}/>
                <Route path="/forgot-password" element={<ForgotPasswordPage />}/>
                <Route path="/reset-password/:token" element={<ResetPasswordPage />}/>

                <Route element={<ProtectedRoute />}>
                    <Route path='/dashboard' element={<DashboardPage />}/>
                    <Route path="/documents" element={<DocumentListPage />} />
                    <Route path="/documents/:id" element={<DocumentDetailPage />} />
                    <Route path="/flashcards" element={<FlashcardsListPage />} />
                    <Route path="/documents/:id/flashcards" element={<FlashcardsPage />} />
                    <Route path="/quizzes" element={<QuizListPage />} />
                    <Route path="/quizzes/:id" element={<QuizTakePage />} />
                    <Route path="/quizzes/:id/results" element={<QuizResultPage />} />
                    <Route path="/fill-in-the-blank" element={<FillInBlankListPage />} />
                    <Route path="/fill-in-the-blank/:id" element={<FillInBlankTakePage />} />
                    <Route path="/fill-in-the-blank/:id/results" element={<FillInBlankResultPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path='/progress' element={<ProgressPage />}/>
                    <Route path='/achievements' element={<AchievementListPage/>}/>
                    <Route path='/achievements/features' element={<AllFeaturesPage/>}/>
                    <Route path='/scheduling' element={<SchedulingPage/>}/>
                    <Route path='/admin/users' element={<UserManagementPage/>}/>
                    <Route path='/admin/settings' element={<SettingsPage/>}/>
                </Route>

                <Route path="*" element={<NotFoundPage />}/>
            </Routes>
        </Router>
    )
}

export default App
