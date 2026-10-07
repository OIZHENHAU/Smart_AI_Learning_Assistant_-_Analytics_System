import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { ListChecks } from 'lucide-react';
import toast from 'react-hot-toast';
import moment from 'moment';
import problemSetService from '../../services/ProblemSetService';
import Spinner from '../../components/common/Spinner';
import BlankPassage from '../../components/classes/ProblemSet/BlankPassage';
import AttachmentList from '../../components/classes/ProblemSet/AttachmentList';
import QuestionComments from '../../components/classes/ProblemSet/QuestionComments';
import { hasDescription } from '../../components/classes/ProblemSet/publishChecks';
import { useScrollToHash } from '../../utils/useScrollToHash';

//Read-only: what a student has saved on a problem set they haven't submitted yet, or the blank questions when
//they haven't saved anything. Staff reach it from the Comments page. A submitted set goes to the submission page.
const StudentDraftViewPage = () => {
    const { classData } = useOutletContext();
    const { setId, studentId } = useParams();
    const { hash } = useLocation();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        problemSetService.getStudentAttemptView(classData.id, setId, studentId)
            .then((result) => {
                if (result.data.alreadyAttempted) {
                    navigate(`/classes/${classData.id}/submission/${result.data.attemptId}${hash}`, { replace: true });
                } else {
                    setData(result.data);
                }
            })
            .catch((error) => {
                toast.error(error.error || "Failed to open this student's attempt.");
                console.error(error);
                navigate(`/classes/${classData.id}/comments`);
            })
            .finally(() => setLoading(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classData.id, setId, studentId]);

    useScrollToHash(!loading && !!data);

    if (loading || !data) {
        return <div className='flex justify-center py-12'><Spinner /></div>;
    }

    const answers = new Map((data.draft?.answers || []).map((a) => [a.questionId, a]));
    const filesOf = (questionId) => (data.draft?.files || []).filter((f) => f.question_id === questionId);

    return (
        <div className='max-w-4xl mx-auto space-y-6'>
            <div className='flex flex-wrap items-center justify-between gap-4'>
                <div className='flex items-center gap-4 min-w-0'>
                    <div className='w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0'>
                        <ListChecks className='w-7 h-7 text-purple-600' strokeWidth={2} />
                    </div>
                    <div className='min-w-0'>
                        <h1 className='text-2xl font-bold text-slate-900 truncate'>{data.title}</h1>
                        <p className='text-sm text-slate-500'>
                            <span className='text-purple-600'>{data.studentName}</span> has not submitted yet.{' '}
                            {data.draft ? `Last saved ${moment(data.draft.savedAt).format('D MMM YYYY, h:mma')}.` : 'Nothing has been saved so far.'}
                        </p>
                    </div>
                </div>
                <button onClick={() => navigate(-1)} className='px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold rounded-xl transition-colors'>
                    Back
                </button>
            </div>

            {data.questions.length === 0 && <p className='text-center text-slate-500 py-12'>This problem set has no questions yet.</p>}

            {data.questions.map((q, index) => {
                const answer = answers.get(q.id);
                return (
                    <div key={q.id} id={`question-${q.id}`} className='space-y-4 scroll-mt-24'>
                        <div className='bg-white border-2 border-slate-200 rounded-2xl p-6'>
                            <span className='inline-block px-4 py-2 rounded-xl bg-purple-600 text-white text-sm font-semibold mb-4'>Question {index + 1}</span>

                            {q.type === 'fill_blank' ? (
                                <BlankPassage
                                    html={q.description}
                                    className='text-lg text-slate-800 leading-[2.75]'
                                    renderBlank={(i) => (
                                        <span className={`inline-flex items-center justify-center min-w-28 mx-1 px-4 py-0.5 rounded-lg border-b-2 align-middle text-base ${
                                            answer?.blanks?.[i] ? 'bg-purple-50 border-purple-500 text-purple-700 font-semibold' : 'bg-slate-50 border-slate-300 text-slate-300'
                                        }`}>
                                            {answer?.blanks?.[i] || '—'}
                                        </span>
                                    )}
                                />
                            ) : (
                                <>
                                    {hasDescription(q.description)
                                        ? <div className='rich-content text-lg font-semibold text-slate-900 leading-relaxed' dangerouslySetInnerHTML={{ __html: q.description }} />
                                        : <h3 className='text-lg font-semibold text-slate-900 leading-relaxed'>{q.title}</h3>}

                                    {q.type !== 'open_ended' && (
                                        <div className='space-y-3 mt-5'>
                                            {q.options.map((opt) => {
                                                const isSelected = answer?.optionId === opt.id;
                                                return (
                                                    <div key={opt.id} className={`px-5 py-4 rounded-xl border-2 flex items-center gap-3 ${isSelected ? 'border-purple-500 bg-purple-50 text-purple-900' : 'border-slate-200 text-slate-700'}`}>
                                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-purple-500 bg-purple-500' : 'border-slate-300'}`}>
                                                            {isSelected && <div className='w-2 h-2 rounded-full bg-white' />}
                                                        </div>
                                                        <span className='text-sm font-medium'>{opt.option_text}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        {q.type === 'open_ended' && (
                            <>
                                <AttachmentList files={q.files} folder='problem-set-files' />
                                <div className='bg-white border border-slate-200 rounded-2xl p-5'>
                                    <p className='text-sm font-semibold text-slate-900 mb-2'>Student's Answer (saved, not submitted)</p>
                                    {hasDescription(answer?.text)
                                        ? <div className='rich-content text-sm text-slate-700' dangerouslySetInnerHTML={{ __html: answer.text }} />
                                        : <p className='text-sm text-slate-400'>No answer written yet.</p>}
                                    <AttachmentList files={filesOf(q.id)} folder='problem-set-answers' className='mt-3' />
                                </div>
                            </>
                        )}

                        <QuestionComments classId={classData.id} setId={setId} questionId={q.id} collapsible />
                    </div>
                );
            })}
        </div>
    );
};

export default StudentDraftViewPage;
