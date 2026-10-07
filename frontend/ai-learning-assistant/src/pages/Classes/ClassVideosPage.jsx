import React, { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Video, Plus, Pencil, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import toast from 'react-hot-toast';
import moment from 'moment';
import classVideoService from '../../services/ClassVideoService';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';

const STAFF_ROLES = ['lecturer', 'parents', 'admin'];
const inputClass = 'w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400';

//Lecture videos of the class. Lecturer/parents/admin create, edit and delete; students watch the published ones.
const ClassVideosPage = () => {
    const { classData } = useOutletContext();
    const { user } = useAuth();
    const navigate = useNavigate();
    const canManage = STAFF_ROLES.includes(user?.role);

    const [videos, setVideos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [title, setTitle] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [ascending, setAscending] = useState(true);
    const [creating, setCreating] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const hasFilters = title || startDate || endDate;

    const fetchVideos = async () => {
        try {
            const result = await classVideoService.getVideos(classData.id, { title, startDate, endDate });
            setVideos(Array.isArray(result?.data) ? result.data : []);

        } catch (error) {
            toast.error(error.error || "Failed to load the videos.");
            console.error(error);

        } finally {
            setLoading(false);
        }
    };

    //Runs on mount, then (debounced) whenever a filter changes.
    useEffect(() => {
        const timeout = setTimeout(fetchVideos, 400);
        return () => clearTimeout(timeout);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classData.id, title, startDate, endDate]);

    const videoPath = (video) => `/classes/${classData.id}/video/${video.id}`;

    const handleCreate = async () => {
        setCreating(true);
        try {
            const result = await classVideoService.createVideo(classData.id);
            navigate(`/classes/${classData.id}/video/${result.data.id}`);

        } catch (error) {
            toast.error(error.error || "Failed to create the video.");
            console.error(error);
            setCreating(false);
        }
    };

    const handleConfirmDelete = async () => {
        setDeleting(true);
        try {
            await classVideoService.deleteVideo(classData.id, deleteTarget.id);
            toast.success("Video deleted successfully.");
            setDeleteTarget(null);
            fetchVideos();

        } catch (error) {
            toast.error(error.error || "Failed to delete the video.");
            console.error(error);

        } finally {
            setDeleting(false);
        }
    };

    //The server sends them oldest first; the Start At arrow flips the order.
    const rows = ascending ? videos : [...videos].reverse();
    const SortIcon = ascending ? ArrowUp : ArrowDown;

    return (
        <div>
            <div className='flex items-center justify-between gap-4 mb-8'>
                <div className='flex items-center gap-4'>
                    <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                        <Video className='w-7 h-7 text-purple-600' />
                    </div>
                    <div>
                        <h2 className='text-2xl font-bold text-slate-900'>Video</h2>
                        <p className='text-sm text-slate-500'>Lecture videos for this class.</p>
                    </div>
                </div>
                {canManage && (
                    <button
                        onClick={handleCreate}
                        disabled={creating}
                        className='flex items-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors'
                    >
                        <Plus className='w-4 h-4' /> {creating ? 'Creating...' : 'Create Video'}
                    </button>
                )}
            </div>

            <div className='flex flex-wrap items-end gap-4 w-full mb-8'>
                <div className='flex-1 min-w-[220px] flex flex-col gap-1.5'>
                    <label htmlFor='video-title-filter' className='text-sm font-medium text-slate-700'>Title or Content:</label>
                    <input id='video-title-filter' type='text' value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
                </div>
                <div className='flex-[1.4] min-w-[280px] flex flex-col gap-1.5'>
                    <span className='text-sm font-medium text-slate-700'>Created At:</span>
                    <div className='flex items-center gap-2'>
                        <input type='date' aria-label='From date' value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
                        <span className='text-sm text-slate-500 shrink-0'>to</span>
                        <input type='date' aria-label='To date' value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} />
                    </div>
                </div>
            </div>

            {loading ? (
                <div className='flex justify-center items-center py-20'><Spinner /></div>
            ) : rows.length === 0 ? (
                <div className='flex flex-col items-center justify-center py-24 text-center'>
                    <div className='w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4'>
                        <Video className='w-8 h-8 text-purple-400' />
                    </div>
                    <h3 className='text-lg font-medium text-slate-700 mb-1'>{hasFilters ? 'No matching video' : 'No videos yet'}</h3>
                    <p className='text-slate-400 text-sm'>
                        {hasFilters ? 'Try changing your search.' : canManage ? 'Click "Create Video" to add the first one.' : 'Nothing has been published yet.'}
                    </p>
                </div>
            ) : (
                <div className='bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-x-auto'>
                    <table className='w-full text-left'>
                        <thead>
                            <tr className='text-sm font-bold text-slate-900 border-b border-slate-200'>
                                <th className='pb-3 pr-4'>S/N</th>
                                <th className='pb-3 pr-4'>Title</th>
                                <th className='pb-3 pr-4'>
                                    <button onClick={() => setAscending((prev) => !prev)} className='inline-flex items-center gap-1 font-bold' aria-label='Change the Start At order'>
                                        Start At <SortIcon className='w-3.5 h-3.5' />
                                    </button>
                                </th>
                                {canManage && <th className='pb-3 pr-4'>Status</th>}
                                <th className='pb-3 text-right'>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((video, index) => (
                                <tr key={video.id} className='border-b border-slate-100 last:border-0'>
                                    <td className='py-4 pr-4 text-sm text-slate-600'>{index + 1}</td>
                                    <td className='py-4 pr-4'>
                                        <button onClick={() => navigate(videoPath(video))} className='text-sm font-semibold text-purple-600 hover:text-purple-700 hover:underline text-left'>
                                            {video.title}
                                        </button>
                                    </td>
                                    <td className='py-4 pr-4 text-sm text-slate-600'>
                                        {moment(video.published_at || video.created_at).format('D MMM YYYY HH:mm')}
                                    </td>
                                    {canManage && (
                                        <td className='py-4 pr-4'>
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                                                video.status === 'published' ? 'bg-purple-100 text-purple-700' : 'bg-amber-100 text-amber-700'}`}>
                                                {video.status}
                                            </span>
                                        </td>
                                    )}
                                    <td className='py-4'>
                                        <div className='flex items-center justify-end gap-2'>
                                            {canManage ? (
                                                <>
                                                    <button
                                                        onClick={() => navigate(videoPath(video))}
                                                        className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 text-xs font-semibold hover:bg-slate-100'
                                                    >
                                                        <Pencil className='w-3.5 h-3.5' /> Edit
                                                    </button>
                                                    <button
                                                        onClick={() => setDeleteTarget(video)}
                                                        className='w-8 h-8 flex items-center justify-center rounded-lg bg-red-500 hover:bg-red-600 text-white'
                                                        aria-label={`Delete ${video.title}`}
                                                    >
                                                        <Trash2 className='w-3.5 h-3.5' />
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    onClick={() => navigate(videoPath(video))}
                                                    className='px-4 py-1.5 rounded-full border border-purple-200 text-purple-600 text-xs font-semibold hover:bg-purple-50'
                                                >
                                                    {video.watched ? 'Rewatch' : 'Watch'}
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <Modal isOpen={!!deleteTarget} onClose={() => !deleting && setDeleteTarget(null)} title='Delete Video'>
                <p className='text-sm text-slate-500 mb-6'>
                    Are you sure you want to delete "{deleteTarget?.title}"? The video and all its comments will be removed. This action cannot be undone.
                </p>
                <div className='flex gap-3'>
                    <button onClick={() => setDeleteTarget(null)} disabled={deleting} className='flex-1 border border-slate-200 text-slate-600 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50'>Cancel</button>
                    <button onClick={handleConfirmDelete} disabled={deleting} className='flex-1 bg-red-500 hover:bg-red-600 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium'>
                        {deleting ? 'Deleting...' : 'Delete'}
                    </button>
                </div>
            </Modal>
        </div>
    );
};

export default ClassVideosPage;
