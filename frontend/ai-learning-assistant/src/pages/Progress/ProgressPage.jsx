import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";
import { Eye, ChevronDown, Activity, HelpCircle, BookMarked, Target, LibraryBig } from "lucide-react";
import progressService from "../../services/ProgressService";
import Spinner from "../../components/common/Spinner";
import Pagination from "../../components/common/Pagination";
import moment from "moment";

const PIE_COLORS = ["#7c3aed", "#818cf8", "#c4b5fd"];

const getOverallPercentageColour = (score) => {
    if (score >= 70) {
        return {
            bar: '#7c3aed',
            bg: "bg-purple-100",
            text: "text-purple-700",
            label: "Mastered"
        };
    } else if (score >= 50) {
        return {
            bar: '#f59e0b',
            bg: "bg-yellow-100",
            text: "text-yellow-700",
            label: "In Progress"
        };
    } else {
        return {
            bar: '#ef4444',
            bg: "bg-red-100",
            text: "text-red-600",
            label: "Not Good"
        }
    }
}

const ProgressPage = () => {
    const navigate = useNavigate();
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);

    const [allTopics, setAllTopics] = useState([]);
    const [isLoadTopic, setIsLoadTopic] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    const [search, setSearch] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const [openTopicCards, setOpenTopicCards] = useState({});
    const [subTopicAndHistoryDetails, setSubTopicAndHistoryDetails] = useState({});

    const fetchAllTopics = async () => {
        try {
            setIsLoadTopic(true);
            const result = await progressService.getAllTopicList({ search, startDate, endDate, page: currentPage });
            setAllTopics(Array.isArray(result?.data) ? result.data : []);
            setTotalPages(result?.pagination?.totalPages || 1);

        } catch (error) {
            console.error("Fail to load all the topics at the progress page due to: ", error);
            setAllTopics([]);

        } finally {
            setIsLoadTopic(false);
        }
    };

    const handleFilterChange = (changeFunc) => (filter) => {
        changeFunc(filter.target.value);
        setCurrentPage(1);
    }

    const handleToggleDownButton = async (documentId) => {
        const isOpen = !!openTopicCards[documentId];

        setOpenTopicCards((prev) => ({
            ...prev,
            [documentId]: !isOpen
        }));

        if (isOpen || subTopicAndHistoryDetails[documentId]) {
            return;
        }

        try {
            const result = await progressService.getSubTopicListAndHistoryDetails(documentId);
            setSubTopicAndHistoryDetails((prev) => ({
                ...prev,
                [documentId]: result.data
            }));

        } catch (error) {
            console.error("Fail to load all the sub-topics and the history details at the progress page due to ", error);
            setSubTopicAndHistoryDetails((prev) => ({
                ...prev,
                [documentId]: {
                    sub_topics: [],
                    quizzes: []
                }
            }));
        }
    };

    useEffect(() => {
        const fetchDashboard = async () => {
            try {
                const dashData = await progressService.getProgressDashboard();
                setDashboard(dashData.data);
            } catch (error) {
                console.error("Failed to load progress data:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchDashboard();
    }, []);

    useEffect(() => {
        const timeOut = setTimeout(fetchAllTopics, 400);
        return () => clearTimeout(timeOut);

    }, [search, startDate, endDate, currentPage]);


    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Spinner />
            </div>
        );
    }

    const weeklyData = (() => {
        const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
        const map = {};
        (dashboard?.weekly_activity || []).forEach(r => { map[r.day?.slice(0, 3)] = parseFloat(r.hours) || 0; });
        return days.map(d => ({ day: d, hours: map[d] || 0 }));
    })();

    const studyTimeData = (dashboard?.study_time_pattern || []).map(r => ({
        name: r.time_of_day,
        value: r.session_count
    }));

    return (
        <div className="space-y-6 max-w-6xl mx-auto">
            {/* Header */}
            <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center shrink-0">
                    <Activity className="w-7 h-7 text-purple-600" strokeWidth={2} />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">View Progress</h1>
                    <p className="text-sm text-slate-500 mt-1">Track your learning performance and improvements</p>
                </div>
            </div>

            {/* Study Time Pattern + Weekly Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <h2 className="text-base font-semibold text-slate-800 mb-4">Study Time Pattern</h2>
                    {studyTimeData.length === 0 ? (
                        <p className="text-sm text-slate-400 text-center py-10">No session data yet.</p>
                    ) : (
                        <div className="flex items-center justify-center gap-6">
                            <ResponsiveContainer width={180} height={180}>
                                <PieChart>
                                    <Pie data={studyTimeData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3}>
                                        {studyTimeData.map((_, i) => (
                                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="space-y-2">
                                {studyTimeData.map((entry, i) => {
                                    const total = studyTimeData.reduce((s, d) => s + d.value, 0);
                                    const pct = total ? Math.round((entry.value / total) * 100) : 0;
                                    return (
                                        <div key={entry.name} className="flex items-center gap-2">
                                            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                                            <span className="text-sm text-slate-600">{entry.name}</span>
                                            <span className="text-sm font-semibold text-slate-800 ml-1">{pct}%</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <h2 className="text-base font-semibold text-slate-800 mb-4">Weekly Activity</h2>
                    {weeklyData.every(d => d.hours === 0) ? (
                        <p className="text-sm text-slate-400 text-center py-10">No activity data yet.</p>
                    ) : (
                        <ResponsiveContainer width="100%" height={200}>
                            <BarChart data={weeklyData} barSize={28}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                                <YAxis allowDecimals={true} tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} unit="h" />
                                <Tooltip cursor={{ fill: "#f5f3ff" }} contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} formatter={(v) => [`${v}h`, "Study Hours"]} />
                                <Bar dataKey="hours" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>

            {/* Search Bar */}
            <div className="flex flex-wrap items-end gap-4">
                <div className="flex-1 min-w-[220px] flex flex-col gap-1.5">
                    <label htmlFor="topic-search" className="text-sm font-medium text-slate-700">Topic or Title</label>
                    <input id="topic-search" type="text" value={search} onChange={handleFilterChange(setSearch)} className="w-full h-11 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-purple-400"/>
                </div>

                <div className="flex-1 min-w-[320px] flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-slate-700">Created At:</span>
                    <div className="flex items-center gap-2">
                        <input type="date" aria-label="From date" value={startDate} onChange={handleFilterChange(setStartDate)} className="w-full h-11 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-purple-400" />
                        <span className="text-sm text-slate-500 shrink-0">to</span>
                        <input type="date" aria-label="To date" value={endDate} onChange={handleFilterChange(setEndDate)} className="w-full h-11 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-purple-400" />
                    </div>
                </div>
            </div>

            {/* Topic List */}
            {isLoadTopic ? (
                <div className="flex items-center justify-center py-10">
                    <Spinner />
                </div>
            ) : (allTopics.length === 0) ? (
                <p className="text-sm text-slate-400 text-center py-10"> No topics are found.</p>
            ) : (
                <div className="space-y-4">
                    {allTopics.map((doc) => {
                        const isOpen = !!openTopicCards[doc.topic];
                        const detail = subTopicAndHistoryDetails[doc.topic];

                        return (
                            <div key={doc.topic} className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden hover:border-purple-300 transition-colors">
                                <button
                                    onClick={() => handleToggleDownButton(doc.topic)}
                                    aria-expanded={isOpen}
                                    className="w-full flex items-center justify-between text-left px-6 py-5"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-11 h-11 rounded-xl bg-purple-100 flex items-center justify-center shrink-0">
                                            <BookMarked className="w-5 h-5 text-purple-600" strokeWidth={2} />
                                        </div>
                                        <div>
                                            <p className="text-base font-semibold text-slate-800">{doc.topic}</p>
                                            <p className="text-sm text-slate-500 mt-1">{moment(doc.upload_date).format("DD MMM YYYY")}</p>
                                        </div>
                                    </div>
                                    <ChevronDown className={`w-5 h-5 text-slate-500 transition-transform ${ isOpen ? "rotate-180" : "" }`}/>
                                </button>

                                {isOpen && (
                                <div className="border-t border-slate-100 px-6 py-5 space-y-6">
                                {!detail && (
                                    <div className="flex items-center justify-center py-6">
                                        <Spinner />
                                    </div>
                                )}

                                {detail && (
                                    (detail.sub_topics.length === 0 && detail.quizzes.length === 0) ? (
                                        <div className="flex items-center justify-center gap-4 py-6">
                                            <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center shrink-0">
                                                <HelpCircle className="w-6 h-6 text-purple-600" />
                                            </div>
                                            <p className="text-base font-medium text-slate-800">No topic and quiz history was found.</p>
                                        </div>
                                    ) : (
                                    <>
                                        {/* Sub-topics */}
                                        <div>
                                            <div className="flex items-center gap-2 mb-4">
                                                <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center shrink-0">
                                                    <LibraryBig className="w-4 h-4 text-purple-600" />
                                                </div>
                                                <h2 className="text-base font-bold text-slate-800">Topic Breakdown</h2>
                                            </div>

                                        {detail.sub_topics.length === 0 ? (
                                            <p className="text-sm text-slate-400 text-center py-4">No sub-topic yet. Please complete the quiz to get the sub-topics.</p>
                                        ) : (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                                                {detail.sub_topics.map((topic) => {
                                                    const style = getOverallPercentageColour(topic.overall_percentage);
                                                    return (
                                                        <div key={topic.topic}>
                                                            <div className="flex items-center justify-between mb-1">
                                                                <span className="text-sm font-medium text-slate-700 truncate max-w-[60%]">{topic.topic}</span>
                                                                <div className="flex items-center gap-2 shrink-0">
                                                                    <span className="text-xs text-slate-400">{topic.correct_answers}/{topic.total_questions}</span>
                                                                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg ${style.bg} ${style.text}`}>
                                                                        {style.label}
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            <div className="w-full bg-slate-100 rounded-full h-2">
                                                                <div 
                                                                    className="h-2 rounded-full transition-all duration-500"
                                                                    style={{ width: `${topic.overall_percentage}%`, backgroundColor: style.bar }}
                                                                />
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                        </div>

                                        {/* Quiz History for this document */}
                                        <div className="pt-8 border-t border-slate-200">
                                            <div className="flex items-center gap-2 mb-4">
                                                <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center shrink-0">
                                                    <Eye className="w-4 h-4 text-purple-600" />
                                                </div>
                                                <h2 className="text-base font-bold text-slate-800">View Quiz Performance</h2>
                                            </div>
                                            {detail.quizzes.length === 0 ? (
                                                <p className="text-sm text-slate-400 text-center py-6">No quizzes completed yet.</p>
                                            ) : (
                                                <div className="divide-y divide-slate-100">
                                                    {detail.quizzes.map((quiz) => (
                                                        <div key={quiz.id} className="flex items-center justify-between py-3">
                                                            <div>
                                                                <p className="text-sm font-semibold text-slate-800">{quiz.title}</p>
                                                                <p className="text-xs text-slate-400 mt-0.5">
                                                                    {moment(quiz.completed_at).format("DD MMM YYYY")}
                                                                </p>
                                                            </div>
                                                            <div className="flex items-center gap-3">
                                                                <span className={`text-sm font-bold ${quiz.score >= 70 ? "text-purple-600" : quiz.score >= 50 ? "text-yellow-600" : "text-red-500"}`}>
                                                                    {quiz.score != null ? `${quiz.score}%`: "-"}
                                                                </span>
                                                                <button
                                                                    onClick={() => navigate(`/quizzes/${quiz.id}/results`)}
                                                                    className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold rounded-lg transition-colors"
                                                                >
                                                                    View
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </>
                                    )
                                )}
                                </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
            {/* Pagination at the bottom */}
            <Pagination page={currentPage} totalPages={totalPages} onChange={setCurrentPage}/>
        </div>
    );
};

export default ProgressPage;
