import React, { useState, useEffect } from "react";
import { FileQuestion } from 'lucide-react';
import toast from 'react-hot-toast';
import fillInBlankService from "../../services/FillInBlankService";
import Spinner from '../../components/common/Spinner';
import FillInBlankCard from '../../components/fillInBlank/FillInBlankCard';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';

const FILTER_INPUT = 'w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400';

const FillInBlankListPage = () => {
    const [loading, setLoading] = useState(true);
    const [sets, setSets] = useState([]);

    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [selectedSet, setSelectedSet] = useState(null);

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("all"); // all | attempted | not_attempted
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const hasFilters = search || status !== "all" || startDate || endDate;
    //The server does the searching; the list it returns is already the filtered one.
    const visibleSets = sets;

    const fetchAllSets = async () => {
        try {
            const data = await fillInBlankService.getAllSets({ search, status, startDate, endDate });
            setSets(Array.isArray(data?.data) ? data.data : []);

        } catch (error) {
            toast.error("Failed to fetch fill-in-the-blank sets at the list page.");
            console.error(error);

        } finally {
            setLoading(false);
        }
    }

    //Runs on mount, then (debounced) whenever a filter changes.
    useEffect(() => {
        const timeout = setTimeout(fetchAllSets, 400);
        return () => clearTimeout(timeout);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, status, startDate, endDate]);

    const handleDeleteRequest = (set) => {
        setSelectedSet(set);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        setDeleting(true);

        try {
            await fillInBlankService.deleteSet(selectedSet.id);
            toast.success(`"${selectedSet.title}" deleted successfully.`);
            setIsDeleteModalOpen(false);
            setSelectedSet(null);
            setSets(sets.filter((s) => s.id !== selectedSet.id));

        } catch (error) {
            toast.error("Failed to delete the set at the fill-in-the-blank list page.");
            console.error(error);

        } finally {
            setDeleting(false);
        }
    }

    const renderAllSetsContent = () => {
        if (loading) {
            return <div className='flex justify-center py-12'><Spinner /></div>;
        }

        if (sets.length === 0 && !hasFilters) {
            return (
                <EmptyState
                    title="No fill-in-the-blank sets created yet."
                    description="Create fill-in-the-blank exercises based on your document to test your understanding."
                />
            );
        }

        if (visibleSets.length === 0) {
            return <EmptyState title="No matching fill-in-the-blank sets." description="Try changing your search." />;
        }

        return (
            <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4'>
                {visibleSets.map((set) => (
                    <FillInBlankCard
                        key={set.id}
                        set={set}
                        onDelete={() => handleDeleteRequest(set)}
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
                    <FileQuestion className='w-7 h-7 text-purple-600' strokeWidth={2} />
                </div>
                <div>
                    <h1 className='text-2xl font-bold text-slate-900'>Fill-In Questions</h1>
                    <p className='text-sm text-slate-500'>Review and retake fill-in-the-blank sets generated from your documents.</p>
                </div>
            </div>

            {(sets.length > 0 || hasFilters) && (
                <div className='flex flex-wrap items-end gap-4 w-full'>
                    <div className='flex-1 min-w-[220px] flex flex-col gap-1.5'>
                        <label htmlFor='set-search' className='text-sm font-medium text-slate-700'>Title or Document:</label>
                        <input id='set-search' type='text' value={search} onChange={(e) => setSearch(e.target.value)} className={FILTER_INPUT} />
                    </div>
                    <div className='w-44 flex flex-col gap-1.5'>
                        <label htmlFor='set-status' className='text-sm font-medium text-slate-700'>Status:</label>
                        <select id='set-status' value={status} onChange={(e) => setStatus(e.target.value)} className={`${FILTER_INPUT} bg-white`}>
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

            {renderAllSetsContent()}

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                title="Delete Set"
            >
                <div className='space-y-4'>
                    <p className='text-sm text-slate-600'>
                        Are you sure you want to delete{' '}
                        <span className='font-semibold'>"{selectedSet?.title}"</span>? This action cannot be undone.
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

export default FillInBlankListPage;
