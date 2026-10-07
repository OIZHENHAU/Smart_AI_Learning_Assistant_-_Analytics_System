import React, { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { BookOpen, Plus, Pencil, Trash2, ChevronDown, CalendarDays } from 'lucide-react';
import toast from 'react-hot-toast';
import moment from 'moment';
import lessonPlanService from '../../services/LessonPlanService';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import LessonPlanModal from '../../components/classes/LessonPlan/LessonPlanModal';
import { getItemType, itemPath } from '../../components/classes/LessonPlan/lessonPlanItems';
import { useAuth } from '../../context/AuthContext';

const STAFF_ROLES = ['lecturer', 'parents', 'admin'];
const inputClass = 'w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400';

const formatWhen = (item) => {
    const start = moment(item.startAt).format('DD-MM-YYYY HH:mm');
    return item.endAt ? `${start} - ${moment(item.endAt).format('DD-MM-YYYY')}` : start;
};

//The class's lesson plan: folders that group videos, problem sets and documents.
//Lecturer/parents/admin create, edit and delete folders; everyone can open them and follow the links.
const ClassLessonPlansPage = () => {
    const { classData } = useOutletContext();
    const { user } = useAuth();
    const canManage = STAFF_ROLES.includes(user?.role);

    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [openIds, setOpenIds] = useState(() => new Set());
    const [modal, setModal] = useState(null); // null = closed, { plan: null } = create, { plan } = edit
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const hasFilters = search || startDate || endDate;

    const fetchPlans = async () => {
        try {
            const result = await lessonPlanService.getLessonPlans(classData.id, { search, startDate, endDate });
            setPlans(Array.isArray(result?.data) ? result.data : []);

        } catch (error) {
            toast.error(error.error || "Failed to load the lesson plans.");
            console.error(error);

        } finally {
            setLoading(false);
        }
    };

    //Runs on mount, then (debounced) whenever a filter changes.
    useEffect(() => {
        const timeout = setTimeout(fetchPlans, 400);
        return () => clearTimeout(timeout);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classData.id, search, startDate, endDate]);

    const toggle = (planId) => setOpenIds((prev) => {
        const next = new Set(prev);
        if (next.has(planId)) next.delete(planId);
        else next.add(planId);
        return next;
    });

    const handleConfirmDelete = async () => {
        setDeleting(true);
        try {
            await lessonPlanService.deleteLessonPlan(classData.id, deleteTarget.id);
            toast.success("Lesson plan deleted successfully.");
            setDeleteTarget(null);
            fetchPlans();

        } catch (error) {
            toast.error(error.error || "Failed to delete the lesson plan.");
            console.error(error);

        } finally {
            setDeleting(false);
        }
    };

    return (
        <div>
            <div className='flex items-center justify-between gap-4 mb-8'>
                <div className='flex items-center gap-4'>
                    <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                        <BookOpen className='w-7 h-7 text-purple-600' />
                    </div>
                    <div>
                        <h2 className='text-2xl font-bold text-slate-900'>Lesson Plan</h2>
                        <p className='text-sm text-slate-500'>The lesson plan for this class.</p>
                    </div>
                </div>
                {canManage && (
                    <button onClick={() => setModal({ plan: null })} className='flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors'>
                        <Plus className='w-4 h-4' /> Create Plan
                    </button>
                )}
            </div>

            <div className='flex flex-wrap items-end gap-4 w-full mb-8'>
                <div className='flex-1 min-w-[220px] flex flex-col gap-1.5'>
                    <label htmlFor='plan-search' className='text-sm font-medium text-slate-700'>Title or Content:</label>
                    <input id='plan-search' type='text' value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass} />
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
            ) : plans.length === 0 ? (
                <div className='flex flex-col items-center justify-center py-24 text-center'>
                    <div className='w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4'>
                        <BookOpen className='w-8 h-8 text-purple-400' />
                    </div>
                    <h3 className='text-lg font-medium text-slate-700 mb-1'>{hasFilters ? 'No matching lesson plan' : 'No lesson plans yet'}</h3>
                    <p className='text-slate-400 text-sm'>
                        {hasFilters ? 'Try changing your search.' : canManage ? 'Click "Create Plan" to add the first one.' : 'Nothing has been published yet.'}
                    </p>
                </div>
            ) : (
                <div className='space-y-4'>
                    {plans.map((plan) => {
                        const isOpen = openIds.has(plan.id) || !!search; //a search opens the matching folders
                        return (
                            <div key={plan.id} className='bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden'>
                                <div className='flex items-center gap-3 px-6 py-4'>
                                    <button onClick={() => toggle(plan.id)} aria-expanded={isOpen} className='flex-1 min-w-0 text-left'>
                                        <h3 className='text-lg font-semibold text-slate-900 truncate'>{plan.title}</h3>
                                        <p className='text-sm text-slate-500'>{moment(plan.plan_date).format('DD MMM YYYY')}</p>
                                    </button>
                                    {canManage && (
                                        <>
                                            <button onClick={() => setModal({ plan })} aria-label={`Edit ${plan.title}`} className='p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-purple-600'>
                                                <Pencil className='w-4 h-4' />
                                            </button>
                                            <button onClick={() => setDeleteTarget(plan)} aria-label={`Delete ${plan.title}`} className='p-2 rounded-lg text-red-500 hover:bg-red-50'>
                                                <Trash2 className='w-4 h-4' />
                                            </button>
                                        </>
                                    )}
                                    <button onClick={() => toggle(plan.id)} aria-label={isOpen ? `Collapse ${plan.title}` : `Expand ${plan.title}`} className='p-2 text-slate-500'>
                                        <ChevronDown className={`w-5 h-5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                                    </button>
                                </div>

                                {isOpen && (
                                    <div className='border-t border-slate-200 px-6 py-5 space-y-5'>
                                        {plan.items.length === 0 ? (
                                            <p className='text-sm text-slate-400'>This folder is empty.</p>
                                        ) : plan.items.map((item) => {
                                            const { icon: Icon, label } = getItemType(item.type);
                                            return (
                                                <div key={`${item.type}-${item.id}`}>
                                                    <Link to={itemPath(classData.id, item)} className='text-base font-semibold text-purple-600 hover:text-purple-700 hover:underline'>
                                                        {item.title}
                                                    </Link>
                                                    <div className='flex flex-wrap items-center gap-2 mt-2'>
                                                        <span className='inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-xs text-slate-600'>
                                                            <Icon className='w-3.5 h-3.5' /> {label}
                                                        </span>
                                                        <span className='inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-xs text-slate-600'>
                                                            <CalendarDays className='w-3.5 h-3.5' /> {formatWhen(item)}
                                                        </span>
                                                        {!item.published && (
                                                            <span className='px-3 py-1 rounded-full bg-amber-100 text-xs font-semibold text-amber-700'>Draft: hidden from students</span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {modal && (
                <LessonPlanModal
                    classId={classData.id}
                    plan={modal.plan}
                    onClose={() => setModal(null)}
                    onSaved={() => { setModal(null); fetchPlans(); }}
                />
            )}

            <Modal isOpen={!!deleteTarget} onClose={() => !deleting && setDeleteTarget(null)} title='Delete Lesson Plan'>
                <p className='text-sm text-slate-500 mb-6'>
                    Are you sure you want to delete "{deleteTarget?.title}"? Only the folder is removed; its videos, problem sets and documents stay in the class.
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

export default ClassLessonPlansPage;
