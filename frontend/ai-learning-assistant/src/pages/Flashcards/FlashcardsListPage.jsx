import React, { useState, useEffect } from "react";
import { Brain, ClipboardListIcon } from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

import flashcardService from "../../services/FlashcardService";
import Spinner from "../../components/common/Spinner";
import EmptyState from "../../components/common/EmptyState";
import Modal from "../../components/common/Modal";
import FlashcardSetCard from "../../components/flashcards/FlashcardSetCard";

const FILTER_INPUT = 'w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400';

const FlashcardsListPage = () => {
    const [loading, setLoading] = useState(true);
    const [flashcardSets, setFlashcardSets] = useState([]);
    const navigate = useNavigate();

    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [selectedSet, setSelectedSet] = useState(null);

    const [search, setSearch] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const hasFilters = search || startDate || endDate;

    //The server does the searching; the list it returns is already the filtered one.
    const fetchAllFlashcards = async () => {
        try {
            const data = await flashcardService.getAllFlashcards({ search, startDate, endDate });
            setFlashcardSets(Array.isArray(data?.data) ? data.data : []);
        } catch (error) {
            toast.error("Failed to fetch flashcards at the flashcard list page.");
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    //Runs on mount, then (debounced) whenever a filter changes.
    useEffect(() => {
        const timeout = setTimeout(fetchAllFlashcards, 400);
        return () => clearTimeout(timeout);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, startDate, endDate]);

    const handleStudy = (set) => {
        navigate(`/documents/${set.document_id}`, {
            state: { tab: "Flashcard", flashcardSetId: set.id },
        });
    };

    const handleDeleteRequest = (set) => {
        setSelectedSet(set);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        setDeleting(true);
        try {
            await flashcardService.deleteFlashcard(selectedSet.id);
            toast.success("Flashcard set deleted successfully.");
            setIsDeleteModalOpen(false);
            setFlashcardSets((prev) => prev.filter((s) => s.id !== selectedSet.id));
            setSelectedSet(null);
        } catch (error) {
            toast.error("Failed to delete the flashcard set.");
            console.error(error);
        } finally {
            setDeleting(false);
        }
    };

    const renderContent = () => {
        if (loading) {
            return (
                <div className="flex justify-center py-12">
                    <Spinner />
                </div>
            );
        }

        if (flashcardSets.length === 0 && hasFilters) {
            return <EmptyState title="No matching flashcards." description="Try changing your search." />;
        }

        if (flashcardSets.length === 0) {
            return (
                <EmptyState
                    title="No flashcards created yet."
                    description="Generate flashcards from your documents to start studying."
                />
            );
        }

        return (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {flashcardSets.map((set) => (
                    <FlashcardSetCard
                        key={set.id}
                        set={set}
                        onStudy={handleStudy}
                        onDelete={handleDeleteRequest}
                    />
                ))}
            </div>
        );
    };

    return (
        <div className="mx-auto max-w-6xl space-y-6">
            {/* Header */}
            <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-purple-100">
                    <ClipboardListIcon className="h-7 w-7 text-purple-600" strokeWidth={2} />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">My Flashcards</h1>
                    <p className="text-sm text-slate-500">
                        Review and study flashcard sets generated from your documents.
                    </p>
                </div>
            </div>

            {(flashcardSets.length > 0 || hasFilters) && (
                <div className="flex flex-wrap items-end gap-4 w-full">
                    <div className="flex-1 min-w-[220px] flex flex-col gap-1.5">
                        <label htmlFor="flashcard-search" className="text-sm font-medium text-slate-700">Title or File Name:</label>
                        <input id="flashcard-search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} className={FILTER_INPUT} />
                    </div>
                    <div className="flex-[1.4] min-w-[280px] flex flex-col gap-1.5">
                        <span className="text-sm font-medium text-slate-700">Created At:</span>
                        <div className="flex items-center gap-2">
                            <input type="date" aria-label="From date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={FILTER_INPUT} />
                            <span className="text-sm text-slate-500 shrink-0">to</span>
                            <input type="date" aria-label="To date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={FILTER_INPUT} />
                        </div>
                    </div>
                </div>
            )}

            {renderContent()}

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                title="Delete Flashcard Set"
            >
                <div className="space-y-4">
                    <p className="text-sm text-slate-600">
                        Are you sure you want to delete{" "}
                        <span className="font-semibold">
                            "{selectedSet?.title ? `Flashcard - ${selectedSet.title}` : "Flashcard Set"}"
                        </span>
                        ? This action cannot be undone.
                    </p>
                    <div className="flex justify-end gap-3 pt-1">
                        <button
                            onClick={() => setIsDeleteModalOpen(false)}
                            disabled={deleting}
                            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition-all hover:bg-slate-50 disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleConfirmDelete}
                            disabled={deleting}
                            className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-red-600 disabled:opacity-50"
                        >
                            {deleting ? "Deleting..." : "Delete"}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default FlashcardsListPage;
