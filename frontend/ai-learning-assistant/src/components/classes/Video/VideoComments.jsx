import React, { useState, useEffect, useRef } from 'react';
import { Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import classVideoService from '../../../services/ClassVideoService';
import Spinner from '../../common/Spinner';
import Modal from '../../common/Modal';
import RichTextEditor from '../RichTextEditor';
import { CommentEntry } from '../Document/CommentThread';
import { useAuth } from '../../../context/AuthContext';

const hasText = (html) => (html || '').replace(/<[^>]*>/g, '').trim().length > 0;

//An editor with its Comment button. onSubmit returns true when it worked, and the box then clears.
const ReplyBox = ({ classId, onSubmit }) => {
    const [value, setValue] = useState('');
    const [editorKey, setEditorKey] = useState(0);
    const [posting, setPosting] = useState(false);

    const submit = async () => {
        setPosting(true);
        const ok = await onSubmit(value);
        setPosting(false);
        if (ok) {
            setValue('');
            setEditorKey((key) => key + 1);
        }
    };

    return (
        <div className='space-y-2'>
            <RichTextEditor key={editorKey} classId={classId} allowImages={false} value={value} onChange={setValue} />
            <button
                onClick={submit}
                disabled={!hasText(value) || posting}
                className='px-5 py-2 rounded-full text-sm font-medium bg-purple-600 hover:bg-purple-700 text-white transition-colors disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed'
            >
                {posting ? 'Posting...' : 'Comment'}
            </button>
        </div>
    );
};

//The messages of one conversation, oldest first, in a box that scrolls. It opens at, and follows, the newest message.
const MessageList = ({ count, children }) => {
    const boxRef = useRef(null);

    useEffect(() => {
        if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
    }, [count]);

    return <div ref={boxRef} className='space-y-3 max-h-80 overflow-y-auto pr-1'>{children}</div>;
};

//Comments on a video.
//  Everyone: comments the staff wrote for the whole class.
//  Private:  one conversation per student, seen only by that student and the staff. A reply typed inside a
//            conversation stays in it. The server decides what each person receives; this only lays it out.
const VideoComments = ({ classId, videoId, canManage }) => {
    const { user } = useAuth();
    const [comments, setComments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [busy, setBusy] = useState(false);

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

    //studentId = the student whose private conversation a staff reply goes into (null = for everyone).
    //A student's own comment is always private to them; the server sets that.
    const post = async (content, studentId = null) => {
        try {
            await classVideoService.createComment(classId, videoId, content, studentId);
            await fetchComments();
            return true;

        } catch (error) {
            toast.error(error.error || "Failed to post the comment.");
            console.error(error);
            return false;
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

    //The list arrives newest first; both the public comments and each conversation are shown oldest first,
    //so the newest message sits just above the comment box.
    const publicComments = comments.filter((comment) => comment.visibility === 'everyone').reverse();
    const conversations = [];
    for (const comment of comments.filter((item) => item.visibility === 'private')) {
        let conversation = conversations.find((item) => item.studentId === comment.student_id);
        if (!conversation) {
            conversation = { studentId: comment.student_id, name: comment.student_name, messages: [] };
            conversations.push(conversation);
        }
        conversation.messages.unshift(comment);
    }
    //A student always has their own conversation card, even before the first message.
    if (!canManage && conversations.length === 0) conversations.push({ studentId: user?.id, name: null, messages: [] });

    const renderComment = (comment) => editing?.id === comment.id ? (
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
        <CommentEntry
            key={comment.id}
            item={comment}
            currentUserId={user?.id}
            canModerate={false}
            onEdit={(item) => setEditing({ id: item.id, content: item.content })}
            onDelete={setDeleteTarget}
        />
    );

    return (
        <div className='bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-4'>
            <h2 className='text-lg font-semibold text-slate-900'>Comments</h2>
            {loading ? (
                <div className='flex justify-center py-6'><Spinner /></div>
            ) : (
                <>
                    {/* Private: one card per student for staff, the student's own card otherwise */}
                    {conversations.map((conversation) => (
                        <div key={conversation.studentId} className='border border-purple-200 bg-purple-50/40 rounded-xl p-3 space-y-3'>
                            <p className='flex items-center gap-1.5 text-xs font-semibold text-slate-600'>
                                <Lock className='w-3.5 h-3.5 shrink-0' />
                                {canManage
                                    ? <>Private conversation with <span className='text-purple-600'>{conversation.name}</span></>
                                    : 'Private conversation with your lecturer'}
                            </p>
                            {conversation.messages.length === 0 && (
                                <p className='text-sm text-slate-400'>Only you and your lecturer can see what you write here.</p>
                            )}
                            {conversation.messages.length > 0 && (
                                <MessageList count={conversation.messages.length}>{conversation.messages.map(renderComment)}</MessageList>
                            )}
                            <ReplyBox classId={classId} onSubmit={(content) => post(content, canManage ? conversation.studentId : null)} />
                        </div>
                    ))}

                    {/* Everyone: only staff can write here */}
                    <div className='space-y-3'>
                        <p className='text-sm font-semibold text-slate-700'>Comments for everyone</p>
                        {publicComments.length === 0
                            ? <p className='text-center text-sm text-slate-400 py-2'>No comments yet.</p>
                            : <MessageList count={publicComments.length}>{publicComments.map(renderComment)}</MessageList>}
                        {canManage && <ReplyBox classId={classId} onSubmit={(content) => post(content)} />}
                    </div>
                </>
            )}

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
