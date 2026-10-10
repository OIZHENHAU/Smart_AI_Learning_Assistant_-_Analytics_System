import React, { useState, useEffect } from "react";
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";
import { Activity } from "lucide-react";
import progressService from "../../services/ProgressService";
import Spinner from "../../components/common/Spinner";

const PIE_COLORS = ["#7c3aed", "#818cf8", "#c4b5fd"];

const ProgressPage = () => {
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);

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
        </div>
    );
};

export default ProgressPage;
