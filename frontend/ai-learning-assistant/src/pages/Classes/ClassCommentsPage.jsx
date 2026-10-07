import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import classCommentService from '../../services/ClassCommentService';
import Spinner from '../../components/common/Spinner';
import Pagination from '../../components/common/Pagination';
import CommentFeedCard from '../../components/classes/Comment/CommentFeedCard';
import { useAuth } from '../../context/AuthContext';

const STAFF_ROLES = ['lecturer', 'parents', 'admin'];
const inputClass = 'w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400';

//Every conversation in the class in one place: problem-set questions, videos and documents.
//Staff see all of them and can search by name; a student sees their own comments and the staff's.
const ClassCommentsPage = () => {
    const { classData } = useOutletContext();
    const { user } = useAuth();
    const isStaff = STAFF_ROLES.includes(user?.role);

    const [threads, setThreads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [name, setName] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const hasFilters = search || name || startDate || endDate;

    const fetchComments = async () => {
        try {
            const result = await classCommentService.getComments(classData.id, { search, name, startDate, endDate, page });
            setThreads(Array.isArray(result?.data?.items) ? result.data.items : []);
            setTotalPages(result?.data?.totalPages || 1);
            //e.g. the last conversation of the last page was just deleted
            if (result?.data?.page && result.data.page !== page) setPage(result.data.page);

        } catch (error) {
            toast.error(error.error || "Failed to load the comments.");
            console.error(error);

        } finally {
            setLoading(false);
        }
    };

    //Runs on mount, then (debounced) whenever a filter or the page changes.
    useEffect(() => {
        const timeout = setTimeout(fetchComments, 400);
        return () => clearTimeout(timeout);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classData.id, search, name, startDate, endDate, page]);

    //A changed filter always starts again from the first page.
    const filter = (setter) => (e) => {
        setter(e.target.value);
        setPage(1);
    };

    return (
        <div>
            <div className='flex items-center gap-4 mb-8'>
                <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                    <MessageSquare className='w-7 h-7 text-purple-600' />
                </div>
                <div>
                    <h2 className='text-2xl font-bold text-slate-900'>Comments</h2>
                    <p className='text-sm text-slate-500'>Discussion and comments for this class.</p>
                </div>
            </div>

            <div className='flex flex-wrap items-end gap-4 w-full mb-8'>
                <div className='flex-1 min-w-[220px] flex flex-col gap-1.5'>
                    <label htmlFor='comment-search' className='text-sm font-medium text-slate-700'>Title or Content:</label>
                    <input id='comment-search' type='text' value={search} onChange={filter(setSearch)} className={inputClass} />
                </div>
                {isStaff && (
                    <div className='flex-1 min-w-[180px] flex flex-col gap-1.5'>
                        <label htmlFor='comment-name' className='text-sm font-medium text-slate-700'>Name:</label>
                        <input id='comment-name' type='text' value={name} onChange={filter(setName)} className={inputClass} />
                    </div>
                )}
                <div className='flex-[1.4] min-w-[280px] flex flex-col gap-1.5'>
                    <span className='text-sm font-medium text-slate-700'>Created At:</span>
                    <div className='flex items-center gap-2'>
                        <input type='date' aria-label='From date' value={startDate} onChange={filter(setStartDate)} className={inputClass} />
                        <span className='text-sm text-slate-500 shrink-0'>to</span>
                        <input type='date' aria-label='To date' value={endDate} onChange={filter(setEndDate)} className={inputClass} />
                    </div>
                </div>
            </div>

            {loading ? (
                <div className='flex justify-center items-center py-20'><Spinner /></div>
            ) : threads.length === 0 ? (
                <div className='flex flex-col items-center justify-center py-24 text-center'>
                    <div className='w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4'>
                        <MessageSquare className='w-8 h-8 text-purple-400' />
                    </div>
                    <h3 className='text-lg font-medium text-slate-700 mb-1'>{hasFilters ? 'No matching comments' : 'No comments yet'}</h3>
                    <p className='text-slate-400 text-sm'>
                        {hasFilters ? 'Try changing your search.' : 'Comments on problem sets, videos and documents will appear here.'}
                    </p>
                </div>
            ) : (
                <>
                    <div className='space-y-4'>
                        {threads.map((thread) => (
                            <CommentFeedCard key={thread.key} classId={classData.id} thread={thread} currentUserId={user?.id} isStaff={isStaff} onChanged={fetchComments} />
                        ))}
                    </div>
                    <div className='mt-6'>
                        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
                    </div>
                </>
            )}
        </div>
    );
};

export default ClassCommentsPage;
