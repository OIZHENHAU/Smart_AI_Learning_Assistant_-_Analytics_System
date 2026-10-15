import React from 'react';
import { X, Award, Trophy } from 'lucide-react';

const BadgeImage = ({ badge, className, icon }) => (
    <div className={`${className} rounded-full bg-purple-100 ring-2 ring-purple-300 flex items-center justify-center overflow-hidden shrink-0`}>
        {badge.image_path ? (
            <img src={badge.image_path} alt={badge.title} className='w-full h-full object-cover'/>
        ) : (
            <Award className={`${icon} text-purple-600`} strokeWidth={2} />
        )}
    </div>
);

const BadgeUnlockedModal = ({ badges, close, viewAchievements }) => {
    if (!badges || badges.length === 0) {
        return null;
    }

    const isOneBadge = (badges.length === 1);

    return (
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4'>
            <div className='relative bg-white rounded-2xl shadow-2xl w-full max-w-md px-6 pt-8 pb-6 flex flex-col items-center text-center'>
                <button
                    onClick={close}
                    aria-label='Close'
                    className='absolute top-3 right-3 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all'
                >
                    <X className='w-4 h-4' />
                </button>

                {isOneBadge ? (
                    <>
                        <BadgeImage badge={badges[0]} className="w-32 h-32 shadow-lg shadow-purple-500/30" icon="w-14 h-14"/>
                        <p className='mt-5 text-xs font-bold tracking-widest uppercase text-purple-700'>New badge unlocked</p>
                        <h2 className='mt-1.5 text-2xl font-extrabold text-slate-900 break-words'>{badges[0].title}</h2>
                        <p className='mt-2 text-sm text-slate-600'>{badges[0].badge_description}</p>
                    </>
                ) : (
                    <>
                        <div className='w-18 h-18 rounded-full bg-purple-100 ring-2 ring-purple-300 flex items-center justify-center'>
                            <Trophy className='w-8 h-8 text-purple-600' strokeWidth={2} />
                        </div>
                        <p className='mt-4 text-xs font-bold tracking-widest uppercase text-purple-700'>New badges unlocked.</p>
                        <h2 className='mt-1.5 text-2xl font-extrabold text-slate-900'>You unlocked {badges.length} badges.</h2>
                        
                        <div className='w-full mt-5 max-h-72 overflow-y-auto space-y-2.5 text-left'>
                            {badges.map((badge) => (
                                <div key={badge.id} className='flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl'>
                                    <BadgeImage badge={badge} className='w-12 h-12' icon="w-5 h-5"/>
                                    <div className='min-w-0'>
                                        <p className='text-sm font-bold text-slate-900 break-words'>{badge.title}</p>
                                        <p className='text-xs text-slate-600'>{badge.badge_description}</p>
                                    </div> 
                                </div>
                            ))}
                        </div>
                    </>
                )}

                <div className='w-full flex gap-3 mt-6'>
                    <button
                        onClick={viewAchievements}
                        className='flex-1 h-11 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50'
                    >
                        View Achievements
                    </button>
                    <button
                        onClick={close}
                        className='flex-1 h-11 rounded-xl bg-linear-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white font-semibold text-sm shadow-lg shadow-purple-500/25'
                    >
                        Continue
                    </button>
                </div>
            </div>
        </div>
    );
};

export default BadgeUnlockedModal;