import React, { useState } from 'react';
import toast from 'react-hot-toast';

const inputClass = 'w-full h-11 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400';

const DailyGoalModal = ({ value, isNew, focuses, onSave, onClose }) => {
    const [goal, setGoal] = useState({ ...value, numAchieve: String(value.numAchieve) });

    const updateGoal = (patch) => setGoal((prev) => ({ ...prev, ...patch }));

    const handleSave = () => {
        const numAchieve = Number(goal.numAchieve);

        if (!goal.description.trim()) {
            toast.error("Please fill in the description.");
            return;
        }
        if (goal.numAchieve === '' || !Number.isInteger(numAchieve) || numAchieve < 1) {
            toast.error("The target number must be a whole number of 1 or more.");
            return;
        }

        onSave({ ...goal, description: goal.description.trim(), numAchieve });
    };

    return (
        <div className='fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4' role='dialog' aria-modal='true' aria-labelledby='daily-goal-title'>
            <div className='bg-white rounded-3xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-8'>
                <h3 id='daily-goal-title' className='text-xl font-bold text-slate-900 mb-6'>{isNew ? 'Add' : 'Edit'} Daily Goal</h3>

                <div className='space-y-4'>
                    <div>
                        <label htmlFor='goal-description' className='text-sm font-medium text-slate-700 mb-1.5 block'>Description</label>
                        <input id='goal-description' value={goal.description} onChange={(e) => updateGoal({ description: e.target.value })} maxLength={255} className={inputClass} autoFocus />
                    </div>

                    <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
                        <div className='sm:col-span-2'>
                            <label htmlFor='goal-focus' className='text-sm font-medium text-slate-700 mb-1.5 block'>What to track</label>
                            <select id='goal-focus' value={goal.mainFocus} onChange={(e) => updateGoal({ mainFocus: e.target.value })} className={`${inputClass} bg-white`}>
                                {focuses.map((focus) => (
                                    <option key={focus.key} value={focus.key}>{focus.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor='goal-target' className='text-sm font-medium text-slate-700 mb-1.5 block'>Target number</label>
                            <input id='goal-target' type='number' min='1' step='1' value={goal.numAchieve} onChange={(e) => updateGoal({ numAchieve: e.target.value })} className={inputClass} />
                        </div>
                    </div>
                </div>

                <div className='flex justify-end gap-3 mt-8'>
                    <button onClick={onClose} className='px-5 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50'>
                        Cancel
                    </button>
                    <button onClick={handleSave} className='px-6 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold'>
                        Save Daily Goal
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DailyGoalModal;
