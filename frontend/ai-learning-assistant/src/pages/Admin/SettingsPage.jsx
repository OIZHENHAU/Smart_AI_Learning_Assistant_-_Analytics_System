import React, { useState, useEffect } from "react";
import { Navigate } from 'react-router-dom';
import { Settings, Plus, Pencil, Trash2, Award, Trophy, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import settingService from '../../services/SettingService';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/common/Spinner';
import DailyGoalModal from '../../components/settings/DailyGoalModal';
import BadgeModal from '../../components/settings/BadgeModal';


//Database rows -> the shape the page works with. "key" identifies a row before it has an id.
const toGoal = (row) => ({
    key: `goal-${row.id}`, id: row.id, description: row.description,
    mainFocus: row.main_focus, numAchieve: row.num_achieve, goalIcon: 'star'
});

const toBadge = (row) => ({
    key: `badge-${row.id}`, id: row.id, title: row.title, description: row.description,
    metric: row.metric, targetValue: row.target_value, imagePreview: row.image_path, imageFile: null
});

const SettingRow = ({ icon, title, description, onEdit, onDelete }) => (
    <div className='bg-white border border-slate-200 rounded-2xl px-6 py-5 shadow-sm flex items-center gap-4'>
        {icon}
        <div className='flex-1 min-w-0'>
            <p className='text-base font-semibold text-slate-800'>{title}</p>
            {description && <p className='text-sm text-slate-500 mt-0.5'>{description}</p>}
        </div>
        <button onClick={onEdit} aria-label={`Edit ${title}`} className='w-10 h-10 flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 transition-colors'>
            <Pencil className='w-5 h-5' />
        </button>
        <button onClick={onDelete} aria-label={`Delete ${title}`} className='w-10 h-10 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 transition-colors'>
            <Trash2 className='w-5 h-5' />
        </button>
    </div>
);

const EmptyState = ({ icon: Icon, message }) => (
    <div className='bg-white rounded-2xl shadow-sm py-14 flex flex-col items-center gap-4'>
        <div className='w-16 h-16 rounded-xl bg-purple-100 flex items-center justify-center'>
            <Icon className='w-9 h-9 text-purple-600' strokeWidth={1.75} />
        </div>
        <p className='text-base text-slate-800'>{message}</p>
    </div>
);

const SettingsPage = () => {
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';

    const [loading, setLoading] = useState(true);
    const [dailyGoals, setDailyGoals] = useState([]);
    const [badges, setBadges] = useState([]);
    const [focuses, setFocuses] = useState([]);
    const [metrics, setMetrics] = useState([]);

    const [goalModal, setGoalModal] = useState(null);     //the daily goal being added or edited
    const [badgeModal, setBadgeModal] = useState(null);   //the badge being added or edited
    const [hasChanges, setHasChanges] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [saving, setSaving] = useState(false);

    const applySettings = (data) => {
        setDailyGoals((data.dailyGoals || []).map(toGoal));
        setBadges((data.badges || []).map(toBadge));
        setHasChanges(false);
    };

    useEffect(() => {
        if (!isAdmin) return;

        const fetchSettings = async () => {
            try {
                const result = await settingService.getSettings();
                applySettings(result.data);
                setFocuses(result.data.focuses || []);
                setMetrics(result.data.metrics || []);

            } catch (error) {
                toast.error(error.error || "Failed to load the settings.");
                console.error(error);

            } finally {
                setLoading(false);
            }
        };
        fetchSettings();
    }, [isAdmin]);

    //Replace the row when it is already in the list, otherwise add it to the end
    const upsert = (list, item) => list.some((row) => row.key === item.key)
        ? list.map((row) => row.key === item.key ? item : row)
        : [...list, item];

    const handleSaveGoal = (goal) => {
        setDailyGoals((prev) => upsert(prev, goal));
        setGoalModal(null);
        setHasChanges(true);
    };

    const handleSaveBadge = (badge) => {
        setBadges((prev) => upsert(prev, badge));
        setBadgeModal(null);
        setHasChanges(true);
    };

    const handleDeleteGoal = (key) => {
        setDailyGoals((prev) => prev.filter((goal) => goal.key !== key));
        setHasChanges(true);
    };

    const handleDeleteBadge = (key) => {
        setBadges((prev) => prev.filter((badge) => badge.key !== key));
        setHasChanges(true);
    };

    const handleConfirmUpdate = async () => {
        setSaving(true);
        try {
            const result = await settingService.updateSettings({ dailyGoals, badges });
            applySettings(result.data);
            setConfirmOpen(false);
            toast.success("The settings were updated successfully.");

        } catch (error) {
            toast.error(error.error || error.message || "Failed to update the settings.");
            console.error(error);

        } finally {
            setSaving(false);
        }
    };

    if (!isAdmin) {
        return <Navigate to='/dashboard' replace />;
    }

    if (loading) {
        return <div className='flex justify-center py-12'><Spinner /></div>;
    }

    return (
        <div className='max-w-6xl mx-auto space-y-8'>
            {/* Header */}
            <div className='flex items-center justify-between gap-4'>
                <div className='flex items-center gap-4'>
                    <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                        <Settings className='w-7 h-7 text-purple-600' strokeWidth={2} />
                    </div>
                    <div>
                        <h1 className='text-2xl font-bold text-slate-900'>Settings</h1>
                        <p className='text-sm text-slate-500'>Make some changes to the system</p>
                    </div>
                </div>
                <button
                    onClick={() => setConfirmOpen(true)}
                    disabled={!hasChanges}
                    className='px-8 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors'
                >
                    Update
                </button>
            </div>

            {/* Daily Goals */}
            <section className='space-y-4'>
                <div className='flex items-center justify-between gap-4'>
                    <h2 className='text-xl font-bold text-slate-900'>Daily Goal</h2>
                    <button
                        onClick={() => setGoalModal({ key: crypto.randomUUID(), description: '', mainFocus: focuses[0]?.key || 'quiz', numAchieve: 1, goalIcon: 'star' })}
                        className='inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold transition-colors'
                    >
                        <Plus className='w-4 h-4' />
                        Add Daily Goal
                    </button>
                </div>

                {dailyGoals.length === 0 && (
                    <EmptyState icon={Trophy} message='No daily goals yet.' />
                )}

                {dailyGoals.map((goal) => {
                    return (
                        <SettingRow
                            key={goal.key}
                            icon={
                                <div className='w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center shrink-0'>
                                    <Star className='w-6 h-6 text-purple-600' />
                                </div>
                            }
                            title={goal.description}
                            onEdit={() => setGoalModal(goal)}
                            onDelete={() => handleDeleteGoal(goal.key)}
                        />
                    );
                })}
            </section>

            {/* Badges */}
            <section className='space-y-4'>
                <div className='flex items-center justify-between gap-4'>
                    <h2 className='text-xl font-bold text-slate-900'>Badge Settings</h2>
                    <button
                        onClick={() => setBadgeModal({ key: crypto.randomUUID(), title: '', description: '', metric: metrics[0]?.key || 'quizzesCompleted', targetValue: 1, imagePreview: null, imageFile: null })}
                        className='inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold transition-colors'
                    >
                        <Plus className='w-4 h-4' />
                        Add Badge
                    </button>
                </div>

                {badges.length === 0 && (
                    <EmptyState icon={Award} message='No badges yet.' />
                )}

                {badges.map((badge) => (
                    <SettingRow
                        key={badge.key}
                        icon={<img src={badge.imagePreview} alt='' className='w-12 h-12 rounded-full object-cover shrink-0' />}
                        title={badge.title}
                        description={badge.description}
                        onEdit={() => setBadgeModal(badge)}
                        onDelete={() => handleDeleteBadge(badge.key)}
                    />
                ))}
            </section>

            {goalModal && (
                <DailyGoalModal
                    value={goalModal}
                    isNew={!dailyGoals.some((goal) => goal.key === goalModal.key)}
                    focuses={focuses}
                    onSave={handleSaveGoal}
                    onClose={() => setGoalModal(null)}
                />
            )}

            {badgeModal && (
                <BadgeModal
                    value={badgeModal}
                    isNew={!badges.some((badge) => badge.key === badgeModal.key)}
                    metrics={metrics}
                    onSave={handleSaveBadge}
                    onClose={() => setBadgeModal(null)}
                />
            )}

            {/* Update Confirmation Modal */}
            {confirmOpen && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm mx-4 p-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 bg-purple-50 rounded-full flex items-center justify-center">
                                <Settings className="w-5 h-5 text-purple-600" />
                            </div>
                            <h2 className="text-lg font-semibold text-slate-800">Update Settings</h2>
                        </div>
                        <p className="text-sm text-slate-500 mb-6">
                            Are you sure you want to save these changes? The daily goals and badges of every user will be updated,
                            and anything you deleted will be removed from their accounts.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setConfirmOpen(false)}
                                disabled={saving}
                                className="flex-1 border border-slate-200 text-slate-600 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmUpdate}
                                disabled={saving}
                                className="flex-1 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium transition-colors"
                            >
                                {saving ? 'Updating...' : 'Confirm'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SettingsPage;
