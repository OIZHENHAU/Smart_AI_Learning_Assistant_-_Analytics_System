import React, { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Trophy, Award } from 'lucide-react';
import toast from 'react-hot-toast';
import classService from '../../services/ClassService';
import Spinner from '../../components/common/Spinner';
import { useAuth } from '../../context/AuthContext';
import { BASE_URL } from '../../utils/apiPath';
import { formatPoints } from '../../utils/formatPoints';

const MAX_VISIBLE_BADGES = 5;

const Player = ({ player, isMe }) => (
    <div className='flex items-center gap-2.5'>
        <div className='w-8 h-8 rounded-full bg-purple-200 flex items-center justify-center text-purple-700 text-xs font-bold shrink-0'>
            {player.username.charAt(0).toUpperCase()}
        </div>
        <span className='text-sm font-medium text-slate-800'>{player.username}</span>
        {isMe && <span className='text-xs font-semibold text-purple-600'>(You)</span>}
    </div>
);

const Badges = ({ badges }) => {
    if (badges.length === 0) return <span className='text-xs text-slate-400'>No badges yet.</span>;

    const visible = badges.slice(0, MAX_VISIBLE_BADGES);
    const remaining = badges.length - visible.length;
    return (
        <div className='flex items-center -space-x-2'>
            {visible.map((badge) => (
                <div
                    key={badge.key}
                    title={badge.title}
                    className='w-8 h-8 rounded-full border-2 border-white bg-slate-100 overflow-hidden flex items-center justify-center shrink-0'
                >
                    {badge.image ? (
                        <img src={`${BASE_URL}${badge.image}`} alt={badge.title} className='w-full h-full object-cover' />
                    ) : (
                        <Award className='w-4 h-4 text-slate-400' strokeWidth={2} />
                    )}
                </div>
            ))}
            {remaining > 0 && (
                <div className='w-8 h-8 rounded-full border-2 border-white bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-600 shrink-0'>
                    +{remaining}
                </div>
            )}
        </div>
    );
};

//The class leaderboard, laid out like the app-wide one: students ranked by level (class points) and by achievements.
const ClassLeaderboardPage = () => {
    const { classData } = useOutletContext();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [board, setBoard] = useState({ byLevel: [], byAchievements: [] });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        classService.getClassLeaderboard(classData.id)
            .then((result) => setBoard({
                byLevel: result?.data?.byLevel || [],
                byAchievements: result?.data?.byAchievements || []
            }))
            .catch((error) => {
                toast.error(error.error || "Failed to load the leaderboard.");
                console.error(error);
            })
            .finally(() => setLoading(false));
    }, [classData.id]);

    if (loading) {
        return <div className='flex items-center justify-center min-h-[60vh]'><Spinner /></div>;
    }

    //Back to the previous page; if the leaderboard was opened directly (no history), go to the class home.
    const handleBack = () => {
        if (window.history.state?.idx > 0) navigate(-1);
        else navigate(`/classes/${classData.id}/home`);
    };

    const rowClass = (player) => `border-b border-slate-100 last:border-0 ${player.user_id === user?.id ? 'bg-purple-50' : ''}`;

    return (
        <div className='space-y-6'>
            <div className='flex items-center justify-between gap-4'>
                <div className='flex items-center gap-4'>
                    <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                        <Trophy className='w-7 h-7 text-purple-600' strokeWidth={2} />
                    </div>
                    <div>
                        <h1 className='text-2xl font-bold text-slate-900'>Leaderboard</h1>
                        <p className='text-sm text-slate-500'>See how you rank against other learners in this class.</p>
                    </div>
                </div>
                <button
                    onClick={handleBack}
                    className='px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold text-sm rounded-xl transition-all'
                >
                    Back
                </button>
            </div>

            <div className='grid grid-cols-1 lg:grid-cols-2 gap-4'>
                {/* By Level */}
                <div className='bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-x-auto'>
                    <h2 className='text-xl font-bold text-slate-900 text-center mb-5'>By Level</h2>
                    <table className='w-full text-left'>
                        <thead>
                            <tr className='text-sm font-semibold text-slate-500 border-b border-slate-200'>
                                <th className='pb-3 pr-4'>Rank</th>
                                <th className='pb-3 pr-4'>Name</th>
                                <th className='pb-3 pr-4'>Level</th>
                                <th className='pb-3'>Experience</th>
                            </tr>
                        </thead>
                        <tbody>
                            {board.byLevel.length === 0 && (
                                <tr><td colSpan={4} className='py-6 text-sm text-slate-400 text-center'>No students yet.</td></tr>
                            )}
                            {board.byLevel.map((player) => (
                                <tr key={player.user_id} className={rowClass(player)}>
                                    <td className='py-4 pr-4 text-sm font-semibold text-slate-900'>{player.rank}</td>
                                    <td className='py-4 pr-4'><Player player={player} isMe={player.user_id === user?.id} /></td>
                                    <td className='py-4 pr-4 text-sm text-slate-600'>{player.level}</td>
                                    <td className='py-4 text-sm text-slate-600'>{formatPoints(player.experience)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* By Achievements */}
                <div className='bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-x-auto'>
                    <h2 className='text-xl font-bold text-slate-900 text-center mb-5'>By Achievements</h2>
                    <table className='w-full text-left'>
                        <thead>
                            <tr className='text-sm font-semibold text-slate-500 border-b border-slate-200'>
                                <th className='pb-3 pr-4'>Rank</th>
                                <th className='pb-3 pr-4'>Name</th>
                                <th className='pb-3'>Achievement</th>
                            </tr>
                        </thead>
                        <tbody>
                            {board.byAchievements.length === 0 && (
                                <tr><td colSpan={3} className='py-6 text-sm text-slate-400 text-center'>No students yet.</td></tr>
                            )}
                            {board.byAchievements.map((player) => (
                                <tr key={player.user_id} className={rowClass(player)}>
                                    <td className='py-4 pr-4 text-sm font-semibold text-slate-900'>{player.rank}</td>
                                    <td className='py-4 pr-4'><Player player={player} isMe={player.user_id === user?.id} /></td>
                                    <td className='py-4'><Badges badges={player.badges} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default ClassLeaderboardPage;
