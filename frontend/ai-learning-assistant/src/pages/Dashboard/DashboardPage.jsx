import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Spinner from '../../components/common/Spinner';
import mainDashboardService from '../../services/DashboardService';
import UserAvatar from '../../components/common/UserAvatar';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { Upload, Languages, Calendar, Bell, TrendingUp, Clock, Award, BookOpen, FileText, Star, Trophy } from 'lucide-react';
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

const ACTIVITY = {
    document_uploaded: { 
        label: 'Uploaded Document' 
    },
    flashcards_created: { 
        label: 'Created Flashcards' 
    },
    quiz_created: { 
        label: 'Created Quiz' 
    },
    fill_in_blank_created: { 
        label: 'Created Fill-In-Blank Questions' 
    }
};


const DashboardPage = () => {
    const { user } = useAuth();
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        mainDashboardService.getMainDashboard()
            .then((result) => setDashboard(result.data))
            .catch((error) => {
                toast.error('Fail to fetch the main dashboard data at the page.');
                console.error(error);
            })
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Spinner />
            </div>
        );
    }

    const progress = dashboard?.progress || { achievements: 0, points: 0, currentStreak: 0, totalDocuments: 0, totalQuizzes: 0 };
    const activities = (dashboard?.activities || []).filter((activity) => ACTIVITY[activity.action]);
    const displayName = dashboard?.profile?.username || user?.username || 'Learner';
    const profileImage = dashboard?.profile?.profile_image ?? user?.profileImage;

    const stats = [
        {
            label: 'Uploaded Document',
            value: progress.totalDocuments,
            icon: BookOpen,
            iconBg: 'bg-blue-100',
            iconColor: 'text-blue-500',
        },
        {
            label: 'Quiz Taken',
            value: progress.totalQuizzes,
            icon: FileText,
            iconBg: 'bg-green-100',
            iconColor: 'text-green-500',
        },
        {
            label: 'Total Points',
            value: progress.points,
            icon: Star,
            iconBg: 'bg-purple-100',
            iconColor: 'text-purple-500',
        },
        {
            label: 'Achievements',
            value: progress.achievements,
            icon: Trophy,
            iconBg: 'bg-orange-100',
            iconColor: 'text-orange-500',
        },
    ];

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            {/* Welcome Header */}
            <div className="flex items-center gap-4">
                {profileImage ? (
                    <UserAvatar image={profileImage} className="w-16 h-16 border-4 border-white shadow-md" />
                ) : (
                    <div className="w-16 h-16 rounded-full bg-purple-200 flex items-center justify-center text-purple-700 text-2xl font-bold border-4 border-white shadow-md shrink-0">
                        {displayName.charAt(0).toUpperCase()}
                    </div>
                )}
                <div className="min-w-0">
                    <h1 className="text-2xl font-bold text-slate-900 break-words">Welcome back, {displayName}!</h1>
                    <p className="text-sm text-slate-500">Continue to your learning journey!</p>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {stats.map((stat) => (
                    <div key={stat.label} className="bg-white border border-slate-200 rounded-2xl flex items-center gap-4 shadow-xl shadow-slate-200/50 p-6 hover:shadow-2xl hover:shadow-slate-300/50 transition-all duration-200 hover:translate-y-1">
                        <div className={`w-12 h-12 rounded-xl ${stat.iconBg} flex items-center justify-center shrink-0`}>
                            <stat.icon className={`w-6 h-6 ${stat.iconColor}`} strokeWidth={2} />
                        </div>
                        <div>
                            <div className="text-2xl font-bold text-slate-900">{stat.value}</div>
                            <div className="text-xs text-slate-500 leading-tight">{stat.label}</div>
                        </div>
                    </div>
                ))}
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
                    <div className="max-h-[400px] overflow-y-auto pr-2 divide-y divide-slate-100">
                        {activities.map((activity) => {
                            const activity_type = ACTIVITY[activity.action];
                            return (
                                <div key={`${activity.action}-${activity.item_id}`} className="flex items-center justify-between py-4 pr-4">
                                    <div className="flex items-start gap-3 min-w-0">
                                        <div className="w-2.5 h-2.5 rounded-full bg-purple-500 mt-1.5 shrink-0" />
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-slate-900 break-words">{activity_type.label}: {activity.title}</p>
                                            <p className="text-xs text-slate-400 mt-0.5">Created on {moment(activity.created_at).format("MMM D, YYYY")}</p>
                                        </div>
                                    </div>
                                    {/* <Link to={activity_type.path(activity)} className="px-5 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold transition-colors shrink-0 ml-4">
                                        View
                                    </Link> */}
                                </div>
                            );
                        })}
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
