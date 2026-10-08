import React, { useState, useEffect } from "react";
import { Plus, Trash2, CircleQuestionMarkIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import quizService from "../../services/QuizService";
import moment from 'moment';
import Spinner from '../../components/common/Spinner';
import QuizCard from '../../components/quizzes/QuizCard';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';

const FILTER_INPUT = 'w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400';

const QuizListPage = () => {
    const [loading, setLoading] = useState(true);
    const [quizzes, setQuizzes] = useState([]);
    const navigate = useNavigate();

    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [selectedQuiz, setSelectedQuiz] = useState(null);

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("all"); // all | attempted | not_attempted
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    //All the user's quizzes are already loaded, so the search bar filters them here on the page.
    //A quiz counts as attempted once it has been completed (the card then shows "View Results").
    const term = search.trim().toLowerCase();
    const visibleQuizzes = quizzes.filter((quiz) => {
        const matchesText = !term || [quiz.title, quiz.document_title, quiz.file_name].some((text) => (text || "").toLowerCase().includes(term));
        const matchesStatus = status === "all" || (status === "attempted") === !!quiz.completed_at;
        const day = quiz.created_at ? moment(quiz.created_at).format("YYYY-MM-DD") : "";
        return matchesText && matchesStatus && (!startDate || day >= startDate) && (!endDate || day <= endDate);
    });

    const fetchAllQuizzes = async () => {
        try {
            const data = await quizService.getAllQuizzes();
            setQuizzes(Array.isArray(data?.data) ? data.data : []);

        } catch (error) {
            toast.error("Failed to fetch quizzes at the quiz list page.");
            console.error(error);

        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchAllQuizzes();
    }, []);

    const handleDeleteRequest = (quiz) => {
        setSelectedQuiz(quiz);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        setDeleting(true);

        try {
            await quizService.deleteQuiz(selectedQuiz.id);
            toast.success(`"${selectedQuiz.title}" deleted successfully.`);
            setIsDeleteModalOpen(false);
            setSelectedQuiz(null);
            setQuizzes(quizzes.filter((q) => q.id !== selectedQuiz.id));

        } catch (error) {
            toast.error("Failed to delete the quiz at the quiz list page.");
            console.error(error);

        } finally {
            setDeleting(false);
        }
    }

    const renderAllQuizzesContent = () => {
        if (loading) {
            return <div className='flex justify-center py-12'><Spinner /></div>;
        }

        if (quizzes.length === 0) {
            return (
                <EmptyState
                    title="No quizzes created yet."
                    description="Create quizzes based on your document to test your understanding."
                />
            );
        }

        if (visibleQuizzes.length === 0) {
            return <EmptyState title="No matching quizzes." description="Try changing your search." />;
        }

        return (
            <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4'>
                {visibleQuizzes.map((quiz) => (
                    <QuizCard
                        key={quiz.id}
                        quiz={quiz}
                        onDelete={() => handleDeleteRequest(quiz)}
                    />
                ))}
            </div>
        );
    }

    return (
        <div className='max-w-6xl mx-auto space-y-6'>
            {/* Header */}
            <div className='flex items-center gap-4'>
                <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                    <CircleQuestionMarkIcon className='w-7 h-7 text-purple-600' strokeWidth={2} />
                </div>
                <div>
                    <h1 className='text-2xl font-bold text-slate-900'>My Quizzes</h1>
                    <p className='text-sm text-slate-500'>Review and retake quizzes generated from your documents.</p>
                </div>
            </div>

            {quizzes.length > 0 && (
                <div className='flex flex-wrap items-end gap-4 w-full'>
                    <div className='flex-1 min-w-[220px] flex flex-col gap-1.5'>
                        <label htmlFor='quiz-search' className='text-sm font-medium text-slate-700'>Title or Document:</label>
                        <input id='quiz-search' type='text' value={search} onChange={(e) => setSearch(e.target.value)} className={FILTER_INPUT} />
                    </div>
                    <div className='w-44 flex flex-col gap-1.5'>
                        <label htmlFor='quiz-status' className='text-sm font-medium text-slate-700'>Status:</label>
                        <select id='quiz-status' value={status} onChange={(e) => setStatus(e.target.value)} className={`${FILTER_INPUT} bg-white`}>
                            <option value='all'>All</option>
                            <option value='attempted'>Attempted</option>
                            <option value='not_attempted'>Not attempted</option>
                        </select>
                    </div>
                    <div className='flex-[1.4] min-w-[280px] flex flex-col gap-1.5'>
                        <span className='text-sm font-medium text-slate-700'>Created At:</span>
                        <div className='flex items-center gap-2'>
                            <input type='date' aria-label='From date' value={startDate} onChange={(e) => setStartDate(e.target.value)} className={FILTER_INPUT} />
                            <span className='text-sm text-slate-500 shrink-0'>to</span>
                            <input type='date' aria-label='To date' value={endDate} onChange={(e) => setEndDate(e.target.value)} className={FILTER_INPUT} />
                        </div>
                    </div>
                </div>
            )}

            {renderAllQuizzesContent()}

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                title="Delete Quiz"
            >
                <div className='space-y-4'>
                    <p className='text-sm text-slate-600'>
                        Are you sure you want to delete{' '}
                        <span className='font-semibold'>"{selectedQuiz?.title}"</span>? This action cannot be undone.
                    </p>
                    <div className='flex justify-end gap-3 pt-1'>
                        <button
                            onClick={() => setIsDeleteModalOpen(false)}
                            disabled={deleting}
                            className='px-4 py-2 text-sm font-semibold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 transition-all'
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleConfirmDelete}
                            disabled={deleting}
                            className='px-4 py-2 text-sm font-semibold text-white bg-red-500 hover:bg-red-600 disabled:opacity-50 rounded-xl transition-all'
                        >
                            {deleting ? 'Deleting...' : 'Delete'}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    )
}

export default QuizListPage;