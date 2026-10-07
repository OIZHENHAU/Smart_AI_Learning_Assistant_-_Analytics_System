import React, { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Users } from 'lucide-react';
import toast from 'react-hot-toast';
import classUserService from '../../services/ClassUserService';
import Spinner from '../../components/common/Spinner';
import Pagination from '../../components/common/Pagination';
import UserAvatar from '../../components/common/UserAvatar';

const inputClass = 'w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-400';

//The students who joined this class. Clicking a name opens that student's achievements.
const ClassUsersPage = () => {
    const { classData } = useOutletContext();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [name, setName] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const hasFilters = name || startDate || endDate;

    //Runs on mount, then (debounced) whenever a filter or the page changes.
    useEffect(() => {
        const timeout = setTimeout(async () => {
            try {
                const result = await classUserService.getUsers(classData.id, { name, startDate, endDate, page });
                setUsers(Array.isArray(result?.data?.items) ? result.data.items : []);
                setTotalPages(result?.data?.totalPages || 1);

            } catch (error) {
                toast.error(error.error || "Failed to load the users.");
                console.error(error);

            } finally {
                setLoading(false);
            }
        }, 400);
        return () => clearTimeout(timeout);
    }, [classData.id, name, startDate, endDate, page]);

    //A changed filter always starts again from the first page.
    const filter = (setter) => (e) => {
        setter(e.target.value);
        setPage(1);
    };

    return (
        <div>
            <div className='flex items-center gap-4 mb-8'>
                <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                    <Users className='w-7 h-7 text-purple-600' />
                </div>
                <div>
                    <h2 className='text-2xl font-bold text-slate-900'>Users</h2>
                    <p className='text-sm text-slate-500'>The people who joined this class.</p>
                </div>
            </div>

            <div className='flex flex-wrap items-end gap-4 w-full mb-8'>
                <div className='flex-1 min-w-[220px] flex flex-col gap-1.5'>
                    <label htmlFor='user-name' className='text-sm font-medium text-slate-700'>Name:</label>
                    <input id='user-name' type='text' value={name} onChange={filter(setName)} className={inputClass} />
                </div>
                <div className='flex-[1.4] min-w-[280px] flex flex-col gap-1.5'>
                    <span className='text-sm font-medium text-slate-700'>Created At:</span>
                    <div className='flex items-center gap-2'>
                        <input type='date' aria-label='From date' value={startDate} onChange={filter(setStartDate)} className={inputClass} />
                        <span className='text-sm text-slate-500 shrink-0'>to</span>
                        <input type='date' aria-label='To date' value={endDate} onChange={filter(setEndDate)} className={inputClass} />
                    </div>
                </div>
            </div>

            {loading ? (
                <div className='flex justify-center items-center py-20'><Spinner /></div>
            ) : users.length === 0 ? (
                <div className='flex flex-col items-center justify-center py-24 text-center'>
                    <div className='w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4'>
                        <Users className='w-8 h-8 text-purple-400' />
                    </div>
                    <h3 className='text-lg font-medium text-slate-700 mb-1'>{hasFilters ? 'No matching students' : 'No students yet'}</h3>
                    <p className='text-slate-400 text-sm'>{hasFilters ? 'Try changing your search.' : 'Students appear here once they join and are approved.'}</p>
                </div>
            ) : (
                <>
                    <div className='bg-white border border-slate-200 rounded-2xl p-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5'>
                        {users.map((student) => (
                            <Link key={student.id} to={`/classes/${classData.id}/users/${student.id}`} className='group flex items-center gap-4 min-w-0'>
                                <UserAvatar image={student.profile_image} />
                                <span className='text-base text-purple-600 group-hover:text-purple-700 group-hover:underline truncate'>{student.username}</span>
                            </Link>
                        ))}
                    </div>
                    <div className='mt-6'>
                        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
                    </div>
                </>
            )}
        </div>
    );
};

export default ClassUsersPage;
