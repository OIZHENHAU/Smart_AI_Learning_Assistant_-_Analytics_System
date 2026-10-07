import React, { useState, useEffect } from 'react';
import { Lock, Globe } from 'lucide-react';
import toast from 'react-hot-toast';
import classVideoService from '../../../services/ClassVideoService';
import Spinner from '../../common/Spinner';
import Modal from '../../common/Modal';
import RichTextEditor from '../RichTextEditor';
import { CommentEntry } from '../Document/CommentThread';
import { useAuth } from '../../../context/AuthContext';

const hasText = (html) => (html || '').replace(/<[^>]*>/g, '').trim().length > 0;

const VideoComments = ({ classId, videoId, canManage }) => {
    const { user } = useAuth();
    const [comments, setComments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [draft, setDraft] = useState('');
    const [editorKey, setEditorKey] = useState(0);
    const [posting, setPosting] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [busy, setBusy] = useState(false);
    const [privateTo, setPrivateTo] = useState(null); // { id, name } = the student a staff reply is private to

    const fetchComments = async () => {
        try {
            const result = await classVideoService.getComments(classId, videoId);
            setComments(Array.isArray(result?.data) ? result.data : []);

        } catch (error) {
            toast.error(error.error || "Failed to load the comments.");
            console.error(error);

        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchComments();
    }, [classId, videoId]);

    const handlePost = async () => {
        setPosting(true);
        try {
            await classVideoService.createComment(classId, videoId, draft, privateTo?.id);
            setPrivateTo(null);
            setDraft('');
            setEditorKey((key) => key + 1);
            await fetchComments();

        } catch (error) {
            toast.error(error.error || "Failed to post the comment.");
            console.error(error);

        } finally {
            setPosting(false);
        }
    };

    const handleSaveEdit = async () => {
        setBusy(true);
        try {
            await classVideoService.updateComment(classId, videoId, editing.id, editing.content);
            setEditing(null);
            await fetchComments();

        } catch (error) {
            toast.error(error.error || "Failed to update the comment.");
            console.error(error);

        } finally {
            setBusy(false);
        }
    };

    const handleConfirmDelete = async () => {
        setBusy(true);
        try {
            await classVideoService.deleteComment(classId, videoId, deleteTarget.id);
            toast.success("Comment deleted.");
            setDeleteTarget(null);
            await fetchComments();

        } catch (error) {
            toast.error(error.error || "Failed to delete the comment.");
            console.error(error);

        } finally {
            setBusy(false);
        }
    };

    return (
        <div className='bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3'>
            <span className='text-sm text-bold text-slate-500'>Enter your comment here</span>
            {privateTo && (
                <p className='flex items-center gap-2 text-xs text-purple-600'>
                    <Lock className='w-3.5 h-3.5' /> Replying privately to {privateTo.name}
                    <button onClick={() => setPrivateTo(null)} className='text-slate-400 hover:text-slate-600'>Cancel</button>
                </p>
            )}
            <RichTextEditor key={editorKey} classId={classId} allowImages={false} value={draft} onChange={setDraft} />
            <div className='flex items-center justify-between gap-3'>
                <button
                    onClick={handlePost}
                    disabled={!hasText(draft) || posting}
                    className='shrink-0 px-5 py-2 rounded-full text-sm font-medium bg-purple-600 hover:bg-purple-700 text-white transition-colors disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed'
                >
                    {posting ? 'Posting...' : 'Comment'}
                </button>
            </div>

            <div className='border-t border-slate-200 pt-3 space-y-3 overflow-y-auto max-h-[28rem]'>
                {loading ? (
                    <div className='flex justify-center py-6'><Spinner /></div>
                ) : comments.length === 0 ? (
                    <p className='text-center text-sm text-slate-400 py-4'>No comments yet.</p>
                ) : comments.map((comment) => editing?.id === comment.id ? (
                    <div key={comment.id} className='space-y-2'>
                        <RichTextEditor classId={classId} allowImages={false} value={editing.content} onChange={(content) => setEditing((prev) => ({ ...prev, content }))} />
                        <div className='flex gap-2'>
                            <button onClick={handleSaveEdit} disabled={!hasText(editing.content) || busy} className='px-4 py-1.5 rounded-full text-sm font-medium bg-purple-600 text-white disabled:opacity-50'>
                                {busy ? 'Saving...' : 'Save'}
                            </button>
                            <button onClick={() => setEditing(null)} disabled={busy} className='px-4 py-1.5 rounded-full text-sm text-slate-500 hover:bg-slate-100'>Cancel</button>
                        </div>
                    </div>
                ) : (
                    <div key={comment.id}>
                        <CommentEntry
                            item={comment}
                            currentUserId={user?.id}
                            canModerate={canManage}
                            onEdit={(item) => setEditing({ id: item.id, content: item.content })}
                            onDelete={setDeleteTarget}
                        />
                        {canManage && comment.visibility === 'private' && (
                            <div className='flex items-center gap-3 mt-1 text-xs'>
                                <span className='inline-flex items-center gap-1 text-slate-500'>
                                    <Lock className='w-3.5 h-3.5' /> Private with {comment.student_name}
                                </span>
                                <button
                                    onClick={() => setPrivateTo({ id: comment.student_id, name: comment.student_name })}
                                    className='font-semibold text-purple-600 hover:text-purple-700'
                                >
                                    Reply privately
                                </button>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            <Modal isOpen={!!deleteTarget} onClose={() => !busy && setDeleteTarget(null)} title='Delete Comment'>
                <p className='text-sm text-slate-500 mb-6'>Are you sure you want to delete this comment? This action cannot be undone.</p>
                <div className='flex gap-3'>
                    <button onClick={() => setDeleteTarget(null)} disabled={busy} className='flex-1 border border-slate-200 text-slate-600 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50'>Cancel</button>
                    <button onClick={handleConfirmDelete} disabled={busy} className='flex-1 bg-red-500 hover:bg-red-600 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium'>
                        {busy ? 'Deleting...' : 'Delete'}
                    </button>
                </div>
            </Modal>
        </div>
    );
};

export default VideoComments;
