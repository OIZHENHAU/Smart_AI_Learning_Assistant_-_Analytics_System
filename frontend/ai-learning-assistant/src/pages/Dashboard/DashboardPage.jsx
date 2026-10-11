import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Spinner from '../../components/common/Spinner';
import Pagination from '../../components/common/Pagination';
import mainDashboardService from '../../services/DashboardService';
import UserAvatar from '../../components/common/UserAvatar';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { Upload, Languages, Calendar, Bell, TrendingUp, Clock, Award } from 'lucide-react';
import moment from 'moment';

const features = [
    {
        title: 'AI Content Generator',
        description: 'Upload PDFs to generate summaries, flashcards, and quizzes',
        icon: Upload,
        bg: 'bg-blue-500',
    },
    {
        title: 'Multilingual Translation',
        description: 'Translate learning content into multiple languages',
        icon: Languages,
        bg: 'bg-green-500',
    },
    {
        title: 'Unlock Achievements',
        description: 'Use points to unlock different learning features, badges and so on.',
        icon: Award,
        bg: 'bg-purple-600',
    },
    {
        title: 'Quiz Calendar',
        description: 'Schedule and track your quiz sessions',
        icon: Calendar,
        bg: 'bg-slate-400',
    },
    {
        title: 'WhatsApp Reminders',
        description: 'Get automated quiz reminders via WhatsApp',
        icon: Bell,
        bg: 'bg-pink-500',
    },
    {
        title: 'Performance Analytics',
        description: 'Track scores and study patterns with AI insights',
        icon: TrendingUp,
        bg: 'bg-violet-500',
    },
];

//What each kind of activity says and where its "View" leads.
const ACTIVITY = {
    document_uploaded: { label: 'Uploaded Document', path: (a) => `/documents/${a.item_id}` },
    flashcards_created: { label: 'Created Flashcards', path: (a) => `/documents/${a.document_id}/flashcards` },
    quiz_attempted: { label: 'Attempted Quiz', path: (a) => `/quizzes/${a.item_id}` },
    quiz_finished: { label: 'Finished Quiz', path: (a) => `/quizzes/${a.item_id}/results` },
    fill_blank_attempted: { label: 'Attempted Fill-In Questions', path: (a) => `/fill-in-the-blank/${a.item_id}` },
    fill_blank_finished: { label: 'Finished Fill-In Questions', path: (a) => `/fill-in-the-blank/${a.item_id}/results` }
};

//"Today, 21:41:10", "Yesterday, 09:02:44", or the full date for anything older.
const formatWhen = (value) => moment(value).calendar(null, {
    sameDay: '[Today], HH:mm:ss',
    lastDay: '[Yesterday], HH:mm:ss',
    lastWeek: 'D MMM YYYY, HH:mm:ss',
    sameElse: 'D MMM YYYY, HH:mm:ss'
});


const DashboardPage = () => {
    const { user } = useAuth();
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activityPage, setActivityPage] = useState(1);

    //Runs on mount, then again whenever the Recent Activity page changes (the spinner only shows the first time).
    useEffect(() => {
        mainDashboardService.getMainDashboard(activityPage)
            .then((result) => setDashboard(result.data))
            .catch((error) => {
                toast.error('Fail to fetch the main dashboard data at the page.');
                console.error(error);
            })
            .finally(() => setLoading(false));
    }, [activityPage]);

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Spinner />
            </div>
        );
    }

    //The user's own app-wide level and experience (from quizzes and fill-in questions), not a class's.
    const progress = dashboard?.progress || { achievements: 0, points: 0, currentStreak: 0 };
    const activities = (dashboard?.activities || []).filter((activity) => ACTIVITY[activity.action]);
    const username = dashboard?.profile?.username || user?.username || 'Learner';
    const displayName = username;

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            {/* Welcome card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-wrap items-center gap-8">
                <UserAvatar image={dashboard?.profile?.profile_image ?? user?.profileImage} className="w-36 h-36" iconClassName="w-20 h-20"/>
                <div className="min-w-0">
                    <h1 className="text-2xl font-bold text-slate-900 break-words">Welcome Back, {displayName}!</h1>
                    <p className="text-sm text-slate-700 mt-1">
                    </p>
                    <div className="flex flex-wrap gap-3 mt-3">
                        <div className="border border-slate-200 rounded-lg px-4 py-3 min-w-32">
                            <p className="text-xs tracking-wide text-slate-500 uppercase">Achievement</p>
                            <p className="text-2xl text-slate-900 mt-1">{progress.achievements}</p>
                        </div>
                        <div className="border border-slate-200 rounded-lg px-4 py-3 min-w-32">
                            <p className="text-xs tracking-wide text-slate-500 uppercase">Points</p>
                            <p className="text-2xl text-slate-900 mt-1">{progress.points}</p>
                        </div>
                        <div className="border border-slate-200 rounded-lg px-4 py-3 min-w-32">
                            <p className="text-xs tracking-wide text-slate-500 uppercase">Streak</p>
                            <p className="text-2xl text-slate-900 mt-1">{progress.currentStreak}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Features */}
            <div>
                <h2 className="text-lg font-bold text-slate-900 mb-4">Features</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {features.map((feature, i) => (
                        <div key={i} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-200">
                            <div className={`w-12 h-12 rounded-xl ${feature.bg} flex items-center justify-center mb-4`}>
                                <feature.icon className="w-6 h-6 text-white" strokeWidth={2} />
                            </div>
                            <h3 className="text-base font-bold text-slate-900 mb-1">{feature.title}</h3>
                            <p className="text-sm text-slate-500 leading-relaxed">{feature.description}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Recent Activity */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center gap-3 pb-4 mb-1 border-b border-slate-200">
                    <Clock className="w-5 h-5 text-slate-500" strokeWidth={2} />
                    <h2 className="text-lg font-bold text-slate-900">Recent Activity</h2>
                </div>

                {activities.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                        {activities.map((activity) => {
                            const kind = ACTIVITY[activity.action];
                            return (
                                <div key={`${activity.action}-${activity.item_id}`} className="flex items-center justify-between py-4">
                                    <div className="flex items-start gap-3 min-w-0">
                                        <div className="w-2.5 h-2.5 rounded-full bg-purple-500 mt-1.5 shrink-0" />
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-slate-900 break-words">{kind.label}: {activity.title}</p>
                                            <p className="text-xs text-slate-400 mt-0.5">{formatWhen(activity.happened_at)}</p>
                                        </div>
                                    </div>
                                    <Link to={kind.path(activity)} className="px-5 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold transition-colors shrink-0 ml-4">
                                        View
                                    </Link>
                                </div>
                            );
                        })}
                        <div className="pt-5">
                            <Pagination page={activityPage} totalPages={dashboard?.activity_pages || 1} onChange={setActivityPage} />
                        </div>
                    </div>
                ) : (
                    <div className="text-center py-10">
                        <p className="text-sm text-slate-500">No recent activity yet.</p>
                        <p className="text-xs text-slate-400 mt-1">Start learning to see your progress here.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DashboardPage;
