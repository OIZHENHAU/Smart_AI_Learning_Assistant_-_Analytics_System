import React, { useState, useEffect } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { Award } from 'lucide-react';
import toast from 'react-hot-toast';
import classUserService from '../../services/ClassUserService';
import Spinner from '../../components/common/Spinner';
import UserAvatar from '../../components/common/UserAvatar';
import { BASE_URL } from '../../utils/apiPath';
import { formatPoints } from '../../utils/formatPoints';

const Stat = ({ label, value }) => (
    <div className='border border-slate-200 rounded-lg px-4 py-3 min-w-28'>
        <p className='text-xs tracking-wide text-slate-500 uppercase'>{label}</p>
        <p className='text-2xl text-slate-900 mt-1'>{value}</p>
    </div>
);

//One student of the class: who they are and the achievements they've earned in it.
const ClassUserProfilePage = () => {
    const { classData } = useOutletContext();
    const { userId } = useParams();
    const navigate = useNavigate();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        classUserService.getProfile(classData.id, userId)
            .then((result) => setProfile(result.data))
            .catch((error) => {
                toast.error(error.error || "Failed to open this student.");
                console.error(error);
                navigate(`/classes/${classData.id}/users`);
            })
            .finally(() => setLoading(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classData.id, userId]);

    if (loading || !profile) {
        return <div className='flex justify-center py-12'><Spinner /></div>;
    }

    return (
        <div className='space-y-6'>
            <div className='bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-wrap items-start gap-6'>
                <UserAvatar image={profile.profile_image} className='w-36 h-36' iconClassName='w-20 h-20' />
                <div className='flex-1 min-w-0'>
                    <h1 className='text-2xl text-slate-900 break-words'>{profile.username}</h1>
                    <p className='text-base font-bold text-slate-900 capitalize'>{profile.role}</p>
                    <p className='text-sm text-slate-700 break-all'>{profile.email}</p>
                    <div className='flex flex-wrap gap-3 mt-3'>
                        <Stat label='Achievements' value={profile.achievements.length} />
                        <Stat label='Level' value={profile.level} />
                        <Stat label='Experience' value={formatPoints(profile.experience)} />
                    </div>
                </div>
                <button onClick={() => navigate(`/classes/${classData.id}/users`)} className='px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold rounded-xl transition-colors'>
                    Back
                </button>
            </div>

            <div>
                <h2 className='text-xl text-slate-900 mb-4'>Achievements</h2>
                {profile.achievements.length === 0 ? (
                    <p className='text-sm text-slate-400'>No achievements earned in this class yet.</p>
                ) : (
                    <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6'>
                        {profile.achievements.map((achievement) => (
                            <div key={achievement.key} title={achievement.description} className='flex flex-col items-center text-center gap-2'>
                                <span className='w-24 h-24 rounded-full bg-purple-100 overflow-hidden flex items-center justify-center'>
                                    {achievement.image
                                        ? <img src={`${BASE_URL}${achievement.image}`} alt='' className='w-full h-full object-cover' />
                                        : <Award className='w-10 h-10 text-purple-500' />}
                                </span>
                                <span className='text-sm text-purple-600 break-words'>{achievement.title}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default ClassUserProfilePage;
