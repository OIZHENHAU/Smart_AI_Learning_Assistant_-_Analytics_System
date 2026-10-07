import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import problemSetService from '../../../services/ProblemSetService';
import classVideoService from '../../../services/ClassVideoService';
import classDocumentService from '../../../services/ClassDocumentService';
import Modal from '../../common/Modal';
import RichTextEditor from '../RichTextEditor';
import { CommentEntry } from '../Document/CommentThread';
import { getItemType } from '../LessonPlan/lessonPlanItems';

const hasText = (html) => (html || '').replace(/<[^>]*>/g, '').trim().length > 0;

//Each source keeps its own endpoints; t = the conversation, m = one message in it.
const API = {
    problem_set: {
        reply: (c, t, content) => problemSetService.createQuestionComment(c, t.setId, t.questionId, { content, parentId: t.threadId }),
        update: (c, t, m, content) => problemSetService.updateQuestionComment(c, t.setId, t.questionId, m.id, { content }),
        remove: (c, t, m) => problemSetService.deleteQuestionComment(c, t.setId, t.questionId, m.id)
    },
    //A staff reply in a student's card carries that student, so it stays private to them.
    video: {
        reply: (c, t, content) => classVideoService.createComment(c, t.videoId, content, t.studentId),
        update: (c, t, m, content) => classVideoService.updateComment(c, t.videoId, m.id, content),
        remove: (c, t, m) => classVideoService.deleteComment(c, t.videoId, m.id)
    },
    document: {
        reply: (c, t, content) => classDocumentService.createComment(c, t.documentId, { content, parentId: t.threadId }),
        update: (c, t, m, content) => classDocumentService.updateComment(c, t.documentId, m.id, { title: m.title, content }),
        remove: (c, t, m) => classDocumentService.deleteComment(c, t.documentId, m.id)
    }
};

//Where the title leads: the video, the document, or the question inside the problem set.
const threadPath = (classId, t, isStaff) => {
    if (t.source === 'video') return `/classes/${classId}/video/${t.videoId}`;
    if (t.source === 'document') return `/classes/${classId}/documents/${t.documentId}`;

    const hash = `#question-${t.questionId}`;
    const set = `/classes/${classId}/problem-sets/${t.setId}`;
    //Staff: the submission when there is one, otherwise what the student has saved so far (or the blank questions).
    if (isStaff) return t.attemptId ? `/classes/${classId}/submission/${t.attemptId}${hash}` : `${set}/students/${t.studentId}${hash}`;
    return `${set}/attempt${t.attemptId ? '/result' : ''}${hash}`;
};

//One conversation on the class Comments page: its title (a link to where it was written), its messages and a reply box.
const CommentFeedCard = ({ classId, thread, currentUserId, isStaff, onChanged }) => {
    const [reply, setReply] = useState('');
    const [editorKey, setEditorKey] = useState(0);
    const [editing, setEditing] = useState(null); // { message, content }
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [busy, setBusy] = useState(false);
    const api = API[thread.source];
    const { icon: Icon, label } = getItemType(thread.source);

    //Runs one change then reloads the page's list. Returns whether it worked.
    const run = async (action, failMessage) => {
        setBusy(true);
        try {
            await action();
            await onChanged();
            return true;

        } catch (error) {
            toast.error(error.error || failMessage);
            console.error(error);
            return false;

        } finally {
            setBusy(false);
        }
    };

    const handleReply = async () => {
        const ok = await run(() => api.reply(classId, thread, reply), "Failed to post the comment.");
        if (ok) {
            setReply('');
            setEditorKey((key) => key + 1);
        }
    };

    const handleSaveEdit = async () => {
        const ok = await run(() => api.update(classId, thread, editing.message, editing.content), "Failed to update the comment.");
        if (ok) setEditing(null);
    };

    const handleConfirmDelete = async () => {
        const ok = await run(() => api.remove(classId, thread, deleteTarget), "Failed to delete the comment.");
        if (ok) {
            toast.success("Comment deleted.");
            setDeleteTarget(null);
        }
    };

    //Deleting the first message of a problem-set or document conversation removes its replies too.
    const deletesAll = deleteTarget && thread.threadId === deleteTarget.id;

    return (
        <div className='bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3'>
            <div>
                <Link to={threadPath(classId, thread, isStaff)} className='text-xl font-semibold text-purple-600 hover:text-purple-700 hover:underline break-words'>
                    {thread.title}
                </Link>
                <p className='flex flex-wrap items-center gap-2 text-sm text-slate-500 mt-1'>
                    <span>Created by <span className='text-purple-600'>{thread.owner_name}</span></span>
                    <span className='inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-xs text-slate-600'>
                        <Icon className='w-3.5 h-3.5' /> {label}
                    </span>
                    {isStaff && thread.isPrivate && (
                        <span className='inline-flex items-center gap-1 text-xs text-slate-500'><Lock className='w-3.5 h-3.5' /> Private</span>
                    )}
                </p>
            </div>

            {thread.messages.map((message) => editing?.message.id === message.id ? (
                <div key={message.id} className='space-y-2'>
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
                    key={message.id}
                    item={message}
                    currentUserId={currentUserId}
                    canModerate={isStaff && thread.source !== 'video'}
                    onEdit={(item) => setEditing({ message: item, content: item.content })}
                    onDelete={setDeleteTarget}
                />
            ))}

            <RichTextEditor key={editorKey} classId={classId} allowImages={false} value={reply} onChange={setReply} />
            <button
                onClick={handleReply}
                disabled={!hasText(reply) || busy}
                className='px-5 py-2 rounded-full text-sm font-medium bg-purple-600 hover:bg-purple-700 text-white transition-colors disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed'
            >
                Comment
            </button>

            <Modal isOpen={!!deleteTarget} onClose={() => !busy && setDeleteTarget(null)} title='Delete Comment'>
                <p className='text-sm text-slate-500 mb-6'>
                    {deletesAll
                        ? 'This is the first message of the conversation, so every reply under it will be deleted too.'
                        : 'Are you sure you want to delete this comment?'} This action cannot be undone.
                </p>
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

export default CommentFeedCard;
