import React, { useState, useEffect } from 'react';
import { BookOpen, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import moment from 'moment';
import lessonPlanService from '../../../services/LessonPlanService';
import Spinner from '../../common/Spinner';
import Modal from '../../common/Modal';
import { ITEM_TYPES, getItemType } from './lessonPlanItems';

const inputClass = 'w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400';

//Create (plan = null) or edit a lesson plan folder: its title, date and the videos / problem sets / documents in it.
//Publish (or Update) asks for confirmation before anything is saved. onSaved() runs after a successful save.
const LessonPlanModal = ({ classId, plan, onClose, onSaved }) => {
    const isEdit = !!plan;
    const [title, setTitle] = useState(plan?.title || '');
    const [planDate, setPlanDate] = useState(plan?.plan_date || moment().format('YYYY-MM-DD'));
    const [items, setItems] = useState(plan?.items.map((i) => ({ type: i.type, id: i.id, title: i.title, published: i.published })) || []);
    const [options, setOptions] = useState(null); // { video: [], problem_set: [], document: [] }
    const [type, setType] = useState('video');
    const [choice, setChoice] = useState('');
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        lessonPlanService.getOptions(classId)
            .then((result) => setOptions(result.data))
            .catch((error) => {
                toast.error(error.error || "Failed to load the class content.");
                console.error(error);
                setOptions({ video: [], problem_set: [], document: [] });
            });
    }, [classId]);

    //What can still be added for the chosen type (not already in the folder).
    const available = (options?.[type] || []).filter((o) => !items.some((i) => i.type === type && i.id === o.id));
    const typeLabel = getItemType(type).label.toLowerCase();

    const handleAdd = () => {
        const option = available.find((o) => String(o.id) === choice);
        if (!option) return;
        setItems((prev) => [...prev, { type, id: option.id, title: option.title, published: option.published }]);
        setChoice('');
    };

    const handleOpenConfirm = () => {
        if (!title.trim()) {
            toast.error("Please enter a title for the lesson plan.");
            return;
        }
        if (!planDate) {
            toast.error("Please choose a date.");
            return;
        }
        setConfirmOpen(true);
    };

    const handleConfirm = async () => {
        setSaving(true);
        try {
            const payload = { title: title.trim(), planDate, items: items.map(({ type: itemType, id }) => ({ type: itemType, id })) };
            if (isEdit) await lessonPlanService.updateLessonPlan(classId, plan.id, payload);
            else await lessonPlanService.createLessonPlan(classId, payload);

            toast.success(isEdit ? "Lesson plan updated successfully." : "Lesson plan created successfully.");
            onSaved();

        } catch (error) {
            toast.error(error.error || "Failed to save the lesson plan.");
            console.error(error);
            setConfirmOpen(false);

        } finally {
            setSaving(false);
        }
    };

    return (
        <div className='fixed inset-0 z-40 bg-black/40 flex items-center justify-center p-4' role='dialog' aria-modal='true' aria-labelledby='lesson-plan-title'>
            <div className='bg-white rounded-3xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-8'>
                <div className='flex items-start justify-between gap-4 mb-6'>
                    <div className='flex items-center gap-4'>
                        <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                            <BookOpen className='w-7 h-7 text-purple-600' />
                        </div>
                        <div>
                            <h3 id='lesson-plan-title' className='text-2xl font-bold text-slate-900'>{isEdit ? 'Edit Lesson Plan' : 'Create Lesson Plan'}</h3>
                            <p className='text-sm text-slate-400'>Group this class's videos, problem sets and documents into one folder.</p>
                        </div>
                    </div>
                    <button onClick={onClose} aria-label='Close' className='text-slate-400 hover:text-slate-600'><X className='w-5 h-5' /></button>
                </div>

                <div className='grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-5 mb-6'>
                    <div>
                        <label htmlFor='plan-title' className='text-sm font-medium text-slate-700 mb-1.5 block'>Title</label>
                        <input id='plan-title' value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} placeholder='e.g. Week 1 - Introduction' className={inputClass} autoFocus />
                    </div>
                    <div>
                        <label htmlFor='plan-date' className='text-sm font-medium text-slate-700 mb-1.5 block'>Date</label>
                        <input id='plan-date' type='date' value={planDate} onChange={(e) => setPlanDate(e.target.value)} className={inputClass} />
                    </div>
                </div>

                <span className='text-sm font-medium text-slate-700 mb-1.5 block'>Add to this folder</span>
                {!options ? (
                    <div className='flex justify-center py-6'><Spinner /></div>
                ) : (
                    <div className='flex flex-wrap gap-2 mb-4'>
                        <select value={type} onChange={(e) => { setType(e.target.value); setChoice(''); }} aria-label='Type of item' className={`${inputClass} sm:w-40`}>
                            {ITEM_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                        </select>
                        <select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label='Item to add' className={`${inputClass} flex-1 min-w-48`}>
                            <option value=''>{available.length ? `Choose a ${typeLabel}...` : `No ${typeLabel} left to add`}</option>
                            {available.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
                        </select>
                        <button
                            onClick={handleAdd}
                            disabled={!choice}
                            className='flex items-center gap-1.5 px-4 h-10 rounded-lg border border-purple-200 text-sm font-medium text-purple-600 hover:bg-purple-50 disabled:opacity-50'
                        >
                            <Plus className='w-4 h-4' /> Add
                        </button>
                    </div>
                )}

                {items.length === 0 ? (
                    <p className='text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl px-4 py-6 text-center'>Nothing in this folder yet.</p>
                ) : (
                    <ul className='space-y-2'>
                        {items.map((item, index) => {
                            const { icon: Icon, label } = getItemType(item.type);
                            return (
                                <li key={`${item.type}-${item.id}`} className='flex items-center gap-3 border border-slate-200 rounded-xl px-4 py-2.5'>
                                    <Icon className='w-4 h-4 text-purple-500 shrink-0' />
                                    <span className='flex-1 min-w-0 truncate text-sm text-slate-700'>{item.title}</span>
                                    {!item.published && <span className='text-[11px] font-semibold text-amber-600 shrink-0'>Draft</span>}
                                    <span className='text-xs text-slate-400 shrink-0'>{label}</span>
                                    <button onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))} aria-label={`Remove ${item.title}`} className='text-slate-300 hover:text-red-500'>
                                        <X className='w-4 h-4' />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
                {items.some((item) => !item.published) && (
                    <p className='text-xs text-amber-600 mt-2'>Draft items stay hidden from students until you publish them.</p>
                )}

                <div className='flex justify-end gap-3 mt-8'>
                    <button onClick={onClose} className='px-5 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50'>Cancel</button>
                    <button onClick={handleOpenConfirm} className='px-6 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold'>
                        {isEdit ? 'Update' : 'Publish'}
                    </button>
                </div>
            </div>

            <Modal isOpen={confirmOpen} onClose={() => !saving && setConfirmOpen(false)} title={isEdit ? 'Update Lesson Plan' : 'Publish Lesson Plan'}>
                <p className='text-sm text-slate-600 mb-6'>
                    {isEdit
                        ? `Save the changes to "${title.trim()}"?`
                        : `Everyone in this class will be able to see "${title.trim()}" with its ${items.length} item${items.length === 1 ? '' : 's'}. Are you sure you want to publish it?`}
                </p>
                <div className='flex gap-3'>
                    <button onClick={() => setConfirmOpen(false)} disabled={saving} className='flex-1 border border-slate-200 text-slate-600 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50'>Cancel</button>
                    <button onClick={handleConfirm} disabled={saving} className='flex-1 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium'>
                        {saving ? 'Saving...' : 'Confirm'}
                    </button>
                </div>
            </Modal>
        </div>
    );
};

export default LessonPlanModal;
