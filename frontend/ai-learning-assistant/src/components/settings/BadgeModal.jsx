import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import toast from 'react-hot-toast';

const inputClass = 'w-full h-11 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400';

//Keep it the same as the fileSize limit in backend/config/badgeImageUpload.js
const MAX_IMAGE_MB = 5;

const BadgeModal = ({ value, isNew, metrics, onSave, onClose }) => {
    const [badge, setBadge] = useState({ ...value, targetValue: String(value.targetValue) });

    const updateBadge = (patch) => setBadge((prev) => ({ ...prev, ...patch }));

    const handleImage = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
            toast.error(`The badge image must be ${MAX_IMAGE_MB}MB or smaller.`);
            return;
        }
        updateBadge({ imageFile: file, imagePreview: URL.createObjectURL(file) });
    };

    const handleSave = () => {
        const targetValue = Number(badge.targetValue);

        if (!badge.imagePreview) {
            toast.error("Please upload a badge image.");
            return;
        }
        if (!badge.title.trim() || !badge.description.trim()) {
            toast.error("Please fill in the title and the description.");
            return;
        }
        if (badge.targetValue === '' || !Number.isInteger(targetValue) || targetValue < 1) {
            toast.error("The target number must be a whole number of 1 or more.");
            return;
        }

        onSave({ ...badge, title: badge.title.trim(), description: badge.description.trim(), targetValue });
    };

    return (
        <div className='fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4' role='dialog' aria-modal='true' aria-labelledby='badge-modal-title'>
            <div className='bg-white rounded-3xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-8'>
                <h3 id='badge-modal-title' className='text-xl font-bold text-slate-900 mb-6'>{isNew ? 'Add' : 'Edit'} Badge</h3>

                <div className='flex flex-col items-center mb-5'>
                    <label className='w-28 h-28 rounded-full border-2 border-dashed border-purple-300 bg-purple-50 flex items-center justify-center cursor-pointer overflow-hidden hover:border-purple-400'>
                        {badge.imagePreview
                            ? <img src={badge.imagePreview} alt='Badge preview' className='w-full h-full object-cover' />
                            : <Upload className='w-8 h-8 text-purple-400' />}
                        <input type='file' accept='image/png,image/jpeg' className='hidden' onChange={handleImage} aria-label='Upload badge image' />
                    </label>
                    <span className='text-xs text-slate-400 mt-2'>PNG or JPG, square, up to {MAX_IMAGE_MB}MB</span>
                </div>

                <div className='space-y-4'>
                    <div>
                        <label htmlFor='badge-title' className='text-sm font-medium text-slate-700 mb-1.5 block'>Badge Title</label>
                        <input id='badge-title' value={badge.title} onChange={(e) => updateBadge({ title: e.target.value })} maxLength={255} className={inputClass} />
                    </div>

                    <div>
                        <label htmlFor='badge-description' className='text-sm font-medium text-slate-700 mb-1.5 block'>Description</label>
                        <textarea
                            id='badge-description'
                            value={badge.description}
                            onChange={(e) => updateBadge({ description: e.target.value })}
                            rows={3}
                            maxLength={255}
                            className='w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400'
                        />
                    </div>

                    <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
                        <div className='sm:col-span-2'>
                            <label htmlFor='badge-metric' className='text-sm font-medium text-slate-700 mb-1.5 block'>What to track</label>
                            <select id='badge-metric' value={badge.metric} onChange={(e) => updateBadge({ metric: e.target.value })} className={`${inputClass} bg-white`}>
                                {metrics.map((metric) => (
                                    <option key={metric.key} value={metric.key}>{metric.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor='badge-target' className='text-sm font-medium text-slate-700 mb-1.5 block'>Target number</label>
                            <input id='badge-target' type='number' min='1' step='1' value={badge.targetValue} onChange={(e) => updateBadge({ targetValue: e.target.value })} className={inputClass} />
                        </div>
                    </div>
                </div>

                <div className='flex justify-end gap-3 mt-8'>
                    <button onClick={onClose} className='px-5 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50'>
                        Cancel
                    </button>
                    <button onClick={handleSave} className='px-6 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold'>
                        Save Badge
                    </button>
                </div>
            </div>
        </div>
    );
};

export default BadgeModal;
