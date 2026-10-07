import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { Video, Pencil, UploadCloud } from 'lucide-react';
import toast from 'react-hot-toast';
import classVideoService from '../../services/ClassVideoService';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import VideoComments from '../../components/classes/Video/VideoComments';
import { BASE_URL } from '../../utils/apiPath';

const MAX_SIZE = 500 * 1024 * 1024;

const ClassVideoPage = () => {
    const { classData } = useOutletContext();
    const { videoId } = useParams();
    const navigate = useNavigate();
    const inputRef = useRef(null);
    const watchedRef = useRef(false);

    const [video, setVideo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [title, setTitle] = useState('');
    const [editingTitle, setEditingTitle] = useState(false);
    const [file, setFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [dragging, setDragging] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [saving, setSaving] = useState(null);
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        classVideoService.getVideo(classData.id, videoId)
            .then((result) => {
                setVideo(result.data);
                setTitle(result.data.title);
            })
            .catch((error) => {
                toast.error(error.error || "Failed to open this video.");
                console.error(error);
                navigate(`/classes/${classData.id}/video`);
            })
            .finally(() => setLoading(false));
        
    }, [classData.id, videoId]);

    
    useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

    useEffect(() => {
        if (!dirty) return;
        const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    if (loading || !video) {
        return <div className='flex justify-center py-12'><Spinner /></div>;
    }

    const canManage = video.canManage;
    const isPublished = video.status === 'published';
    const source = previewUrl || (video.file_name ? `${BASE_URL}/uploads/class-videos/${video.file_name}` : null);

    const chooseFile = (chosen) => {
        if (!chosen) return;
        if (chosen.type !== 'video/mp4' || !chosen.name.toLowerCase().endsWith('.mp4')) {
            toast.error("Please choose an MP4 video.");
            return;
        }
        if (chosen.size > MAX_SIZE) {
            toast.error("The video must be 500MB or smaller.");
            return;
        }
        setFile(chosen);
        setPreviewUrl(URL.createObjectURL(chosen));
        setDirty(true);
    };

    const save = async (mode) => {
        setSaving(mode);
        setProgress(0);
        try {
            const result = await classVideoService.saveVideo(classData.id, videoId, { title: title.trim(), file, publish: mode === 'publish' }, setProgress);
            setVideo(result.data);
            setTitle(result.data.title);
            setFile(null);
            setPreviewUrl(null);
            setDirty(false);
            setConfirmOpen(false);
            toast.success(result.message || "Saved.");

        } catch (error) {
            toast.error(error.error || "Failed to save the video.");
            console.error(error);

        } finally {
            setSaving(null);
        }
    };

    const handleSaveDraft = () => {
        if (!title.trim()) {
            toast.error("Please enter a title for the video.");
            return;
        }
        save('draft');
    };

    const handleOpenConfirm = () => {
        if (!title.trim()) {
            toast.error("Please enter a title for the video.");
            return;
        }
        if (!source) {
            toast.error("Please upload a video first.");
            return;
        }
        setConfirmOpen(true);
    };

    const handlePlay = () => {
        if (canManage || watchedRef.current) return;
        watchedRef.current = true;
        classVideoService.markWatched(classData.id, videoId).catch((error) => console.error(error));
    };

    return (
        <div className='space-y-6'>
            <div className='flex flex-wrap items-center justify-between gap-4'>
                <div className='flex items-center gap-4 min-w-0 flex-1'>
                    <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                        <Video className='w-7 h-7 text-purple-600' />
                    </div>
                    {canManage && editingTitle ? (
                        <input
                            autoFocus
                            value={title}
                            onChange={(e) => { setTitle(e.target.value); setDirty(true); }}
                            onBlur={() => setEditingTitle(false)}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }}
                            maxLength={255}
                            aria-label='Video title'
                            className='text-xl font-bold text-slate-900 border-b-2 border-purple-400 bg-transparent focus:outline-none min-w-0 flex-1'
                        />
                    ) : (
                        <div className='flex items-center gap-2 min-w-0'>
                            <h1 className='text-xl font-bold text-slate-900 truncate'>{canManage ? title : `Watching ${video.title}`}</h1>
                            {canManage && (
                                <button onClick={() => setEditingTitle(true)} aria-label='Edit the title' className='text-slate-600 hover:text-purple-600 shrink-0'>
                                    <Pencil className='w-4 h-4' />
                                </button>
                            )}
                        </div>
                    )}
                </div>
                {canManage && (
                    <div className='flex items-center gap-3'>
                        {saving === 'draft' && file
                            ? <span className='text-xs text-slate-500'>Uploading... {progress}%</span>
                            : dirty && <span className='text-xs text-amber-600'>Unsaved changes</span>}
                        {!isPublished && (
                            <button
                                onClick={handleSaveDraft}
                                disabled={!!saving || !dirty}
                                className='border border-purple-300 text-purple-600 hover:bg-purple-50 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 disabled:hover:bg-transparent'
                            >
                                {saving === 'draft' ? 'Saving...' : 'Save as Draft'}
                            </button>
                        )}
                        <button
                            onClick={handleOpenConfirm}
                            disabled={!!saving || (isPublished && !dirty)}
                            className='px-8 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors'
                        >
                            {isPublished ? 'Update' : 'Publish'}
                        </button>
                    </div>
                )}
            </div>

            {/* One centred column: the video (or the upload box) on top, the comments below it */}
            <div className='max-w-5xl mx-auto space-y-6'>
                <div>
                    {canManage && (
                        <input ref={inputRef} type='file' accept='video/mp4,.mp4' className='hidden' aria-label='Choose an MP4 video' onChange={(e) => { chooseFile(e.target.files?.[0]); e.target.value = ''; }} />
                    )}

                    {source ? (
                        <>
                            {canManage && (
                                <div className='flex justify-end mb-3'>
                                    <button onClick={() => inputRef.current?.click()} disabled={!!saving} className='px-5 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-sm font-semibold'>
                                        Reupload Video
                                    </button>
                                </div>
                            )}
                            {/* key remounts the player when the video changes */}
                            <video key={source} src={source} controls onPlay={handlePlay} className='w-full rounded-xl bg-black shadow-sm aspect-video'>
                                Your browser can't play this video.
                            </video>
                            {file && <p className='text-xs text-amber-600 mt-2'>New video selected ({file.name}). It's uploaded when you save.</p>}
                        </>
                    ) : canManage ? (
                        <div
                            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                            onDragLeave={() => setDragging(false)}
                            onDrop={(e) => { e.preventDefault(); setDragging(false); chooseFile(e.dataTransfer.files?.[0]); }}
                            className={`flex flex-col items-center justify-center text-center gap-3 py-20 px-4 rounded-2xl border-2 border-dashed transition-colors ${
                                dragging ? 'border-purple-400 bg-purple-50' : 'border-slate-300 bg-white'}`}
                        >
                            <UploadCloud className='w-16 h-16 text-slate-800' />
                            <p className='text-xl font-bold text-slate-900'>Drag and drop video files to upload</p>
                            <p className='text-sm text-slate-500'>Your video will be private until you publish it. MP4, up to 500MB.</p>
                            <button onClick={() => inputRef.current?.click()} className='mt-2 px-6 py-2.5 rounded-xl border border-slate-300 text-base font-semibold text-slate-800 hover:bg-slate-50'>
                                Select files
                            </button>
                        </div>
                    ) : (
                        <p className='text-center text-sm text-slate-400 py-20'>This video isn't available yet.</p>
                    )}
                </div>

                <VideoComments classId={classData.id} videoId={videoId} canManage={canManage} />
            </div>

            <Modal isOpen={confirmOpen} onClose={() => !saving && setConfirmOpen(false)} title={isPublished ? 'Update Video' : 'Publish Video'}>
                <p className='text-sm text-slate-600 mb-4'>
                    {isPublished
                        ? `Save the changes to "${title.trim()}"? Students will see the updated video.`
                        : `Once published, students in this class will be able to watch "${title.trim()}". Are you sure you want to publish it?`}
                </p>
                {saving && file && (
                    <div className='mb-4'>
                        <div className='h-2 bg-slate-100 rounded-full overflow-hidden'>
                            <div className='h-full bg-purple-600 transition-all' style={{ width: `${progress}%` }} />
                        </div>
                        <p className='text-xs text-slate-500 mt-1'>Uploading... {progress}%</p>
                    </div>
                )}
                <div className='flex gap-3'>
                    <button onClick={() => setConfirmOpen(false)} disabled={!!saving} className='flex-1 border border-slate-200 text-slate-600 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50'>Cancel</button>
                    <button onClick={() => save(isPublished ? 'update' : 'publish')} disabled={!!saving} className='flex-1 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium'>
                        {saving ? 'Saving...' : 'Confirm'}
                    </button>
                </div>
            </Modal>
        </div>
    );
};

export default ClassVideoPage;
