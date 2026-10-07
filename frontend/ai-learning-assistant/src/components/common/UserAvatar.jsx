import React from 'react';
import { UserRound } from 'lucide-react';
import { BASE_URL } from '../../utils/apiPath';

//A round profile picture, or the grey placeholder when the user hasn't uploaded one.
//className sets the size (e.g. 'w-16 h-16'); iconClassName sizes the placeholder icon.
const UserAvatar = ({ image, className = 'w-16 h-16', iconClassName = 'w-9 h-9' }) => (
    <span className={`rounded-full bg-slate-300 overflow-hidden flex items-center justify-center shrink-0 ${className}`}>
        {image
            ? <img src={`${BASE_URL}/uploads/profile-images/${image}`} alt='' className='w-full h-full object-cover' />
            : <UserRound className={`text-white ${iconClassName}`} />}
    </span>
);

export default UserAvatar;
