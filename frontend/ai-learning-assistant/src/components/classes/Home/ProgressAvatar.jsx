import React from 'react';
import UserAvatar from '../../common/UserAvatar';

const SIZE = 168;
const STROKE = 6;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

//The profile picture inside a ring that fills as the student gets closer to the next level,
//with a badge under it. percent = 0-100.
const ProgressAvatar = ({ image, percent, badge }) => (
    <div className='relative shrink-0' style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} className='-rotate-90' role='img' aria-label={`${percent}% of the way to the next level`}>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill='none' strokeWidth={STROKE} className='stroke-slate-200' />
            <circle
                cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill='none' strokeWidth={STROKE} strokeLinecap='round'
                strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - Math.min(100, Math.max(0, percent)) / 100)}
                className='stroke-purple-600 transition-all duration-500'
            />
        </svg>
        <div className='absolute inset-0 flex items-center justify-center'>
            <UserAvatar image={image} className='w-36 h-36' iconClassName='w-20 h-20' />
        </div>
        <span className='absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-lg bg-purple-600 text-white text-sm font-semibold'>
            {badge}
        </span>
    </div>
);

export default ProgressAvatar;
