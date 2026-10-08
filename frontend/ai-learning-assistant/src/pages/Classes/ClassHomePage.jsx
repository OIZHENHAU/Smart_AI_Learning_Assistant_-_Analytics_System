import React, { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Home } from 'lucide-react';
import toast from 'react-hot-toast';
import moment from 'moment';
import classService from '../../services/ClassService';
import Spinner from '../../components/common/Spinner';
import UserAvatar from '../../components/common/UserAvatar';
import ProgressAvatar from '../../components/classes/Home/ProgressAvatar';
import { formatPoints } from '../../utils/formatPoints';

const Stat = ({ label, value, to }) => {
    const box = (
        <div className={`border border-slate-200 rounded-lg px-4 py-3 min-w-32 ${to ? 'hover:border-purple-300 transition-colors' : ''}`}>
            <p className='text-xs tracking-wide text-slate-500 uppercase'>{label}</p>
            <p className='text-2xl text-slate-900 mt-1'>{value}</p>
        </div>
    );
    return to ? <Link to={to}>{box}</Link> : box;
};

const formatDate = (value) => value ? moment(value).format('D MMM YYYY HH:mm') : '-';

const ClassHomePage = () => {
    const { classData } = useOutletContext();
    const [home, setHome] = useState(null);
    const [loading, setLoading] = useState(true);
    const base = `/classes/${classData.id}`;

    useEffect(() => {
        classService.getHome(classData.id)
            .then((result) => setHome(result.data))
            .catch((error) => {
                toast.error(error.error || "Failed to load the home page.");
                console.error(error);
            })
            .finally(() => setLoading(false));
    }, [classData.id]);

    //Where "Resume" leads: the builder / video page for staff, the attempt for a student.
    const pendingPath = (item) => {
        if (item.type === 'video') return `${base}/video/${item.id}`;
        return home.isStaff ? `${base}/problem-sets/${item.id}` : `${base}/problem-sets/${item.id}/attempt`;
    };

    //A student's link opens their OWN attempt of that problem set, never the classmate's answers.
    const activityPath = (activity) => {
        if (activity.type === 'video') return `${base}/video/${activity.item_id}`;
        return home.isStaff ? `${base}/submission/${activity.attempt_id}` : `${base}/problem-sets/${activity.item_id}/attempt`;
    };

    return (
        <div>
            <div className='flex items-center gap-4 mb-8'>
                <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                    <Home className='w-7 h-7 text-purple-600' />
                </div>
                <div>
                    <h2 className='text-2xl font-bold text-slate-900'>Home</h2>
                    <p className='text-sm text-slate-500'>An overview of this class.</p>
                </div>
            </div>

            {loading ? (
                <div className='flex justify-center items-center py-20'><Spinner /></div>
            ) : !home ? (
                <p className='text-center text-slate-500 py-20'>The home page could not be loaded.</p>
            ) : (
                <div className='space-y-8'>
                    <div className='bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-wrap items-center gap-8'>
                        {home.isStaff
                            ? <UserAvatar image={home.profile.profile_image} className='w-40 h-40' iconClassName='w-24 h-24' />
                            : <ProgressAvatar image={home.profile.profile_image} percent={home.progress.percent} badge={formatPoints(home.progress.experience)} />}
                        <div className='min-w-0'>
                            <h1 className='text-2xl text-slate-900 break-words'>{home.profile.username}</h1>
                            <p className='text-base font-bold text-slate-900 capitalize'>{home.profile.role}</p>
                            {home.isStaff ? (
                                <p className='text-sm text-slate-700 break-all'>{home.profile.email}</p>
                            ) : (
                                <p className='text-sm text-slate-700'>
                                    {home.progress.xpToNext === null ? 'You have reached the highest level.' : `${formatPoints(home.progress.xpToNext)} XP to the next level.`}
                                </p>
                            )}
                            <div className='flex flex-wrap gap-3 mt-3'>
                                {home.isStaff ? (
                                    <>
                                        <Stat label='Submission' value={home.stats.submissions} to={`${base}/submission`} />
                                        <Stat label='Request' value={home.stats.requests} to={`${base}/permission`} />
                                        <Stat label='Comment' value={home.stats.comments} to={`${base}/comments`} />
                                    </>
                                ) : (
                                    <>
                                        <Stat label='Achievements' value={home.progress.achievements} />
                                        <Stat label='Level' value={home.progress.level} />
                                        <Stat label='Experience' value={formatPoints(home.progress.experience)} />
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    <section>
                        <h2 className='text-xl text-slate-900 mb-3'>Pending Assessments</h2>
                        <div className='bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-x-auto'>
                            {home.pending.length === 0 ? (
                                <p className='text-sm text-slate-400'>
                                    {home.isStaff ? 'You have no drafts waiting to be published.' : 'You have no saved attempts waiting to be submitted.'}
                                </p>
                            ) : (
                                <table className='w-full text-sm'>
                                    <thead>
                                        <tr className='text-left font-bold text-slate-900 border-b border-slate-200'>
                                            <th className='pb-3 pr-4'>Title</th>
                                            <th className='pb-3 pr-4'>Starts at</th>
                                            <th className='pb-3 pr-4'>Ends at</th>
                                            <th className='pb-3'><span className='sr-only'>Action</span></th>
                                        </tr>
                                    </thead>
                                    <tbody className='divide-y divide-slate-100'>
                                        {home.pending.map((item) => (
                                            <tr key={`${item.type}-${item.id}`}>
                                                <td className='py-4 pr-4'>
                                                    <Link to={pendingPath(item)} className='text-purple-600 hover:text-purple-700 hover:underline'>{item.title}</Link>

                                                </td>
                                                <td className='py-4 pr-4 text-slate-700 whitespace-nowrap'>{formatDate(item.starts_at)}</td>
                                                <td className='py-4 pr-4 text-slate-700 whitespace-nowrap'>{formatDate(item.ends_at)}</td>
                                                <td className='py-4 text-right'>
                                                    <Link to={pendingPath(item)} className='inline-block px-4 py-1.5 rounded-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold'>
                                                        Resume
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </section>

                    <section>
                        <h2 className='text-xl text-slate-900 mb-3'>Latest Activities</h2>
                        <div className='bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4'>
                            {home.activities.length === 0 ? (
                                <p className='text-sm text-slate-400'>Nothing has happened yet.</p>
                            ) : home.activities.map((activity) => (
                                <div key={`${activity.type}-${activity.item_id}-${activity.user_id}`} className='flex items-center gap-3'>
                                    <UserAvatar image={activity.profile_image} className='w-11 h-11' iconClassName='w-6 h-6' />
                                    <div className='min-w-0'>
                                        <p className='text-sm text-slate-800'>
                                            <Link to={`${base}/users/${activity.user_id}`} className='text-purple-600 hover:text-purple-700 underline'>{activity.username}</Link>
                                            {' '}{activity.action}{' '}
                                            <Link to={activityPath(activity)} className='text-purple-600 hover:text-purple-700 underline'>{activity.title}</Link>
                                        </p>
                                        <p className='text-xs text-slate-500'>{moment(activity.happened_at).format('dddd, MMMM D YYYY, HH:mm')}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};

export default ClassHomePage;
