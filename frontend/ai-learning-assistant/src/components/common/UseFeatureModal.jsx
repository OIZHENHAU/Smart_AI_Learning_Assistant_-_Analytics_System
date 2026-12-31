import React from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from './Modal';

const UseFeatureModal = ({ isOpen, onClose, onConfirm, feature, name }) => {
    const navigate = useNavigate();
    const hasUnlock = feature?.num_unlock > 0;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={hasUnlock ? `Use a ${name} unlock?` : `No ${name} unlocks available`}
        >
            <p className='text-sm text-slate-600'>
                {hasUnlock ? (
                    <>
                        You have{' '}
                        <span className='font-semibold text-purple-600'>
                            {feature.num_unlock}/{feature.limit_number}
                        </span>{' '}
                        available. Do you want to use one to generate a new set?
                    </>
                ) : (
                    `Redeem one for ${feature?.point_needed ?? 8} points to generate a new set.`
                )}
            </p>
            <div className='flex justify-end gap-3 pt-5'>
                <button
                    type='button'
                    onClick={onClose}
                    className='px-4 py-2 text-sm font-semibold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-all'
                >
                    Cancel
                </button>
                <button
                    type='button'
                    onClick={hasUnlock ? onConfirm : () => navigate('/achievements/features')}
                    className='px-4 py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl transition-all'
                >
                    {hasUnlock ? 'Confirm' : 'Redeem'}
                </button>
            </div>
        </Modal>
    );
};

export default UseFeatureModal;
