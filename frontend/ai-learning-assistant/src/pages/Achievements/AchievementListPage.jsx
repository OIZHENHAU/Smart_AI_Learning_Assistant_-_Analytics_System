import React, { useState, useEffect, useCallback } from "react";
import toast from 'react-hot-toast';
import Spinner from "../../components/common/Spinner";
import UserAvatar from "../../components/common/UserAvatar";
import achievementService from "../../services/AchievementService";
import { useAuth } from "../../context/AuthContext";
import { Award, Flame, Lock, Shield, Bot, Gift, Star, CheckSquare, Calendar, NotepadText,
        Trophy, BadgeCheckIcon, Upload, Snowflake, AlertTriangleIcon, NotebookPenIcon, Check
} from 'lucide-react';
import CountdownTimer from "../../components/common/CountdownTimer";
import { useNavigate } from 'react-router-dom';


//Determine a suitable icon components for the unlock features.
const getUnlockFeaturesIcon = (uf) => {
    const key = (uf.specific_type || "").toString().toLowerCase();

    if (key.includes('hint')) {
        return Bot;

    } else if (key.includes('block')) {
        return Shield;

    } else if (key.includes('extra attempt')) {
        return AlertTriangleIcon;

    } else if (key.includes('stop')) {
        return Snowflake;

    } else if (key.includes('flashcards')) {
        return NotepadText;

    } else if (key.includes('fill-in-blanks')) {
        return NotebookPenIcon;

    } else {
        return Star;
    }

};

const AchievementListPage = () => {
    const { user } = useAuth();
    const [achievementStatistic, setAchievementStatistic] = useState(null);
    const [allDailyGoals, setAllDailyGoals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [resetTimeInSeconds, setResetTimeInSeconds] = useState(null);
    const [allUnlockBadges, setAllUnlockBadges] = useState([]);
    const [allUnlockFeatures, setAllUnlockFeatures] = useState([]);
    const [confirmFeature, setConfirmFeature] = useState(null);
    const [redeemingFeature, setRedeemingFeature] = useState(false);
    const [claimedGoalId, setClaimedGoalId] = useState(null);
   
    const navigate = useNavigate();

    const fetchStatistics = useCallback(async () => {
        try {
            //Get the achievement statistic of the user
            const statisticResponse = await achievementService.getAchievementStatistics();
            const data = Array.isArray(statisticResponse?.data) ? statisticResponse.data[0] : statisticResponse?.data;
            setAchievementStatistic(data || null);

            //Get all the daily goals of the user
            const allDailyGoalsResponse = await achievementService.getAllDailyGoals();
            const rawDailyGoals = Array.isArray(allDailyGoalsResponse?.data) ? allDailyGoalsResponse.data : [];
            setAllDailyGoals(rawDailyGoals);

            //Get the meta data time for countdown
            const meta_time = allDailyGoalsResponse.meta || {};

            if (typeof meta_time.reset_in_seconds === "number") {
                setResetTimeInSeconds(meta_time.reset_in_seconds);

            } else if (meta_time.reset_at) {
                const nextTime = new Date(meta_time.reset_at);
                const remainingSeconds = Math.max(0, Math.floor((nextTime - new Date()) / 1000));
                setResetTimeInSeconds(remainingSeconds);

            } else {
                setResetTimeInSeconds(null);
            }

            //Get all unlock badges based on the user id
            const allBadgesResponse = await achievementService.getAllBadges();
            setAllUnlockBadges(Array.isArray(allBadgesResponse?.data) ? allBadgesResponse.data : []);

            //Get all unlock features baed on the user id
            const allUnlockFeatures = await achievementService.getAllUnlockFeatures();
            const rawUnlockFeatures = Array.isArray(allUnlockFeatures?.data) ? allUnlockFeatures.data : [];
            const unlockFeaturesWithIcons = rawUnlockFeatures.map(g => ({ ...g, icon: getUnlockFeaturesIcon(g) }));
            setAllUnlockFeatures(unlockFeaturesWithIcons);

        } catch (error) {
            toast.error('Fail to load the achievement data.');
            console.error("Fail to load the achievement data at the achievement list page due to: " + error);

        } finally {
            setLoading(false);
        }
    }, []);

    const handleClaimDailyGoal = async (goal) => {
        if (claimedGoalId) {
            return;
        }
        setClaimedGoalId(goal.id);

        try {
            const response = await achievementService.claimDailyGoal(goal.id);

            setAllDailyGoals((prev) => prev.map((g) => (g.id === goal.id) ? { ...g, is_claimed: 1} : g));
            setAchievementStatistic((prev) => ({ ...prev, total_points: response?.data?.total_points ?? (prev?.total_points ?? 0) + 1 }));
            toast.success("1 point calimed successfully.");

        } catch (error) {
            const message = error?.response?.data?.message || "Failed to claim the daily goals."
            toast.error(message);

        } finally {
            setClaimedGoalId(null);

        }
    }

    useEffect(() => {
        let cancelled = false;
        let timeoutId;

        const poll = async () => {
            await fetchStatistics();
            
            if (!cancelled) {
                timeoutId = setTimeout(poll, 1000);
            }
        };

        poll();

        return () => {
            cancelled = true;
            clearTimeout(timeoutId);
        };

    }, [fetchStatistics]);

    //Handle the button when the user click any features to redeem
    const handleRedeemUnlockFeature = (item) => {
        setConfirmFeature(item);
    };

    //Called when the user confirm inside the modal
    const confirmRedeemUnlockFeature = async () => {
        if (!confirmFeature) {
            return;
        }
        setRedeemingFeature(true);

        try {
            await achievementService.redeemUnlockFeature(confirmFeature.id);

            toast.success(`"${confirmFeature.feature_name}" redeemed successfully!`);

        } catch (error) {
            const message = error?.response?.data?.message || `Failed to redeem "${confirmFeature.feature_name}".`;
            toast.error(message);

        } finally {
            setRedeemingFeature(false);
            setConfirmFeature(null);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Spinner />
            </div>
        );
    }

    //tHE Achievemnt Statistics
    const totalPoints = achievementStatistic?.total_points ?? 0;
    const currentStreak = achievementStatistic?.current_steak ?? 0;
    const unlockedBadges = allUnlockBadges.filter((badge) => badge.is_unlocked).length;

    //The three stat cards: Total Points, Current Streak and Total Achievements
    const statsHeaderCards = [
        { label: 'Total Points', value: totalPoints, backgroundColour: 'bg-purple-100', icon: Gift, iconColour: 'text-purple-500' },
        { label: 'Current Streak', value: currentStreak, backgroundColour: 'bg-red-100', icon: Flame, iconColour: 'text-red-500' },
        { label: 'Total Achievements', value: unlockedBadges, backgroundColour: 'bg-amber-400', icon: Award, iconColour: 'text-white' }
    ];

    return (
        <>
        <div className="max-w-6xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0">
                    <Trophy className="w-7 h-7 text-purple-600" strokeWidth={2} />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Achievements</h1>
                    <p className="text-sm text-slate-500">Learn, earn points, and unlock rewards.</p>
                </div>
            </div>

            {/* Tortal points, current dtreak and total achievements */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {statsHeaderCards.map(({ label, value, backgroundColour, icon: Icon, iconColour }) => (
                    <div key={label} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex items-center gap-4">
                        <div className={`w-14 h-14 rounded-xl ${backgroundColour} flex items-center justify-center shrink-0`}>
                            <Icon className={`w-7 h-7 ${iconColour}`} strokeWidth={2} />
                        </div>
                        <div>
                            <p className="text-sm text-slate-500">{label}</p>
                            <p className="text-2xl font-bold text-slate-900">{value}</p>
                        </div>
                    </div>
                ))}
            </div>
            

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                     {/* Redeem Points */}
                    <div className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-5">
                            <h2 className="text-lg font-bold text-slate-900">Redeem Points</h2>
                            <button
                                onClick={() => navigate('/achievements/features')}
                                className="text-sm font-semibold text-purple-500 hover:text-purple-700"
                            >
                                See All
                            </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            {allUnlockFeatures.length === 0 && (
                                <p className="col-span-full text-sm text-slate-400 text-center py-4">No features yet.</p>
                            )}
                            {allUnlockFeatures.slice(0, 3).map((item) => {
                                const Icon = item.icon || Star;
                                return <div key={item.id} className="group relative bg-white/80 backdrop-blur-xl border-2 border-slate-200 hover:border-purple-400 rounded-2xl p-4 transition-all duration-200 hover:shadow-lg hover:shadow-purple-500/10 flex flex-col justify-between">
                                    <div className="space-y-4">
                                        {/* Cost Badge */}
                                        <div className="inline-flex items-center gap-1.5 py-1 rounded-lg text-xs font-semibold">
                                            <div className="flex items-center gap-1.5 bg-purple-50 border border-purple-200 rounded-lg px-3 py-1">
                                                <span className="text-purple-700">{item.point_needed.toLocaleString()} points</span>
                                            </div>
                                        </div>

                                        <div>
                                            <h3 className="flex items-center gap-2.5 text-base font-semibold text-slate-900 mb-1 line-clamp-2">
                                                <div className="flex items-center justify-center w-9 h-9 rounded-full bg-purple-100 shrink-0">
                                                    <Icon className="w-4 h-4 text-purple-600" strokeWidth={3} />
                                                </div>
                                                <div>
                                                    {item.feature_name}
                                                    <p className="text-xs font-medium text-slate-500 tracking-wide">{item.num_unlock}/{item.limit_number} available</p>
                                                </div>
                                            </h3>
                                            
                                        </div>

                                        {/* Description */}
                                        <div className="pt-2 border-t border-slate-100">
                                            <div className="h-16 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center">
                                                <span className="text-xs font-medium text-slate-600 leading-snug line-clamp-2">{item.feature_description}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Button */}
                                    <div className="mt-2 pt-4 border-t border-slate-100">
                                        <button
                                            onClick={() => handleRedeemUnlockFeature(item)}
                                            className="group/btn relative w-full h-11 bg-linear-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white font-semibold text-sm rounded-xl transition-all duration-200 shadow-lg shadow-purple-500/25 active:scale-95 overflow-hidden"
                                        >
                                            <span className="relative z-10 flex items-center justify-center gap-2">Redeem</span>
                                            <div className="absolute inset-0 bg-linear-to-r from-white/0 via-white/20 to-white/0 -translate-x-full group-hover/btn:translate-x-full transition-transform duration-700" />
                                        </button>
                                    </div>
                                </div>
                            })}
                            
                        </div>
                    </div>
                    
                    {/* Daily Goals */}
                    <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-5">
                            <h2 className="text-lg font-bold text-slate-900">Daily Goals</h2>
                            <span className="text-xs text-slate-400">
                                Reset in {' '}
                                {resetTimeInSeconds != null ? (
                                    <CountdownTimer resetInSeconds={resetTimeInSeconds} onZero={() => { fetchStatistics(); }} />
                                ) : (
                                    "_"
                                )}
                            </span>
                        </div>
                        
                        <div className="space-y-4 max-h-72 overflow-y-auto pr-2">
                            {allDailyGoals.length === 0 && (
                                <p className="text-sm text-slate-400 text-center py-4">No daily goals yet.</p>
                            )}

                            {allDailyGoals.map((goal) => {
                                const numComplete = goal.number_complete ?? 0;
                                const numAchieve = goal.num_achieve ?? 0;
                                const percent = (numAchieve > 0) ? Math.min(100, Math.round((numComplete / numAchieve) * 100)) : 0;
                                const isComplete = (numAchieve > 0) && (numComplete >= numAchieve);
                                const isClaimed = !!goal.is_claimed;
                                const isGoalNowClaimed = claimedGoalId === goal.id;
                                const GoalIcon = Star;

                                return (
                                    <div key={goal.id} className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-lg bg-purple-100 flex items-center justify-center shrink-0">
                                            <GoalIcon className="w-4.5 h-4.5 text-purple-600" strokeWidth={2}/>
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="text-sm font-semibold text-slate-800 mb-1.5 truncate">{goal.goal_description}</div>
                                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                <div className="h-full rounded-full bg-purple-500 transition-all" style={{ width: `${percent}%` }}/>
                                            </div>
                                        </div>

                                        <span className="text-xs font-semibold shrink-0 w-10 text-right text-slate-500">
                                            {isComplete ? (
                                                <BadgeCheckIcon className="w-4 h-4 text-purple-600 ml-auto" strokeWidth={2} />
                                            ) : (
                                                `${numComplete}/${numAchieve}`
                                            )}
                                        </span>

                                        { /* Daily Goal Button */ }
                                        {!isComplete ? (
                                            <button
                                                disabled
                                                className="w-24 h-10 shrink-0 rounded-xl bg-slate-200 text-slate-500 flex items-center justify-center cursor-not-allowed"
                                            >
                                                <Lock className="w-4 h-4" strokeWidth={2} />
                                            </button>
                                        ) : isClaimed ? (
                                            <button
                                                disabled
                                                className="w-24 h-10 shrink-0 rounded-xl bg-purple-100 text-purple-400 text-sm font-semibold flex items-center justify-center gap-1 cursor-not-allowed"
                                            >
                                                <Check className="w-4 h-4" strokeWidth={2.5}/> Claimed
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => handleClaimDailyGoal(goal)}
                                                disabled={isGoalNowClaimed}
                                                className="w-24 h-10 shrink-0 rounded-xl bg-linear-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white text-sm font-semibold shadow-lg shadow-purple-500/25 active:scale-95 transition-all disabled:opacity-60"
                                            >
                                                {isGoalNowClaimed ? '...' : 'Claim'}
                                            </button>
                                        ) }
                                    </div>
                                );
                            })}

                        </div>
                    </div>
            </div>

            { /* Badges Table */ }
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="max-h-[560px] overflow-auto pr-2">
                    <table className="w-full text-left">
                        <thead className="sticky top-0 z-10 bg-white">
                            <tr className="text-sm font-bold text-slate-900">
                                <th className="pb-3 pr-4 border-b border-slate-200">Badges</th>
                                <th className="pb-3 pr-4 border-b border-slate-200">Title</th>
                                <th className="pb-3 pr-4 border-b border-slate-200">Description</th>
                                <th className="pb-3 pr-6 border-b border-slate-200">Requirements</th>
                            </tr>
                        </thead>
                        <tbody>
                            {allUnlockBadges.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="py-6 text-sm text-slate-400 text-center">No badges available yet.</td>
                                </tr>
                            )}

                            {allUnlockBadges.map((badge) => {
                                const target = badge.target_value || 0;
                                const current = badge.current_value ?? 0;
                                const percent = (target > 0) ? Math.min(100, Math.round((current / target) * 100)) : 0;
                                const isLocked = !badge.is_unlocked;

                                return (
                                    <tr key={badge.id} className="border-b border-slate-100 last:border-0">
                                        <td className="py-4 pr-4">
                                            <div className="w-14 h-14 rounded-full flex items-center justify-center bg-slate-100 overflow-hidden">
                                                {isLocked ? (
                                                    <Lock className="w-5 h-5 text-slate-400" strokeWidth={2} />
                                                ) : badge.image_path ? (
                                                    <img src={badge.image_path} alt={badge.title} className="w-full h-full object-cover"/>
                                                ) : (
                                                    <Award className="w-6 h-6 text-slate-400" strokeWidth={2} />
                                                )}
                                            </div>
                                        </td>
                                        <td className="py-4 pr-4 text-sm font-semibold text-slate-900">{badge.title}</td>
                                        <td className="py-4 pr-4 text-sm text-slate-600">{badge.badge_description}</td>
                                        <td className="py-4 pr-6">
                                            <div className="flex items-center justify-between gap-4 mb-1.5">
                                                <span className="text-sm text-slate-600">- {badge.requirement_label || badge.badge_description}</span>
                                                <span className="text-xs font-semibold text-slate-500 shrink-0">{current}/{target}</span>
                                            </div>
                                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                <div className="h-full bg-purple-500 rounded-full" style={{width: `${percent}%`}}></div>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
        
        {confirmFeature && (
            <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
                    <h3 className="text-lg font-bold text-slate-900 mb-2">Confirm Redemption</h3>
                    <p className="text-sm text-slate-600 mb-5">
                        Redeem <span className="font-semibold">{confirmFeature.feature_name}</span> for{' '}
                        <span className="font-semibold text-purple-600">
                            {confirmFeature.point_needed.toLocaleString()} points
                        </span>?
                    </p>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setConfirmFeature(null)}
                            disabled={redeemingFeature}
                            className="flex-1 h-10 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={confirmRedeemUnlockFeature}
                            disabled={redeemingFeature}
                            className="flex-1 h-10 rounded-xl bg-linear-to-r from-purple-500 to-purple-600 text-white font-semibold text-sm hover:from-purple-600 hover:to-purple-700 disabled:opacity-50"
                        >
                            {redeemingFeature ? 'Redeeming...' : 'Confirm'}
                        </button>
                    </div>
                </div>
            </div>
        )}
        </>
    );
}

export default AchievementListPage;
