import { useState, useEffect } from "react";
import { Activity, Clock, FileText, CheckCircle2, XCircle } from "lucide-react";
import { motion } from "framer-motion";
import { API_BASE } from "../lib/api";

interface Stats {
    totalPages: number;
    activeCrawlers: number;
    successRate: string;
    avgDuration: string;
    totalScrapes: number;
    totalCrawls: number;
    completedScrapes: number;
    failedScrapes: number;
}

function formatNumber(num: number): string {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
}

export function DashboardStats() {
    const [data, setData] = useState<Stats | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch(`${API_BASE}/v1/jobs/stats`)
            .then(r => r.json())
            .then(res => { if (res.success) setData(res.data); })
            .catch(err => console.error("Failed to fetch stats:", err))
            .finally(() => setLoading(false));
    }, []);

    if (loading || !data) {
        return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[...Array(4)].map((_, i) => (
                    <div key={i} className="glass p-6 rounded-2xl border border-white/5 shadow-lg shadow-black/20 animate-pulse h-32" />
                ))}
            </div>
        );
    }

    const stats = [
        {
            label: "Total Jobs",
            value: formatNumber(data.totalPages),
            change: `${data.totalScrapes} scrapes · ${data.totalCrawls} crawls`,
            icon: FileText,
            color: "text-blue-400",
            bg: "bg-blue-400/10",
            border: "border-blue-400/20",
        },
        {
            label: "Active Workers",
            value: data.activeCrawlers.toString(),
            change: data.activeCrawlers > 0 ? "Processing" : "Idle",
            icon: Activity,
            color: "text-emerald-400",
            bg: "bg-emerald-400/10",
            border: "border-emerald-400/20",
        },
        {
            label: "Success Rate",
            value: data.successRate,
            change: `${data.failedScrapes} failed`,
            icon: data.failedScrapes > 0 ? XCircle : CheckCircle2,
            color: data.failedScrapes > 0 ? "text-amber-400" : "text-primary",
            bg: data.failedScrapes > 0 ? "bg-amber-400/10" : "bg-primary/10",
            border: data.failedScrapes > 0 ? "border-amber-400/20" : "border-primary/20",
        },
        {
            label: "Avg. Duration",
            value: data.avgDuration,
            change: "per scrape job",
            icon: Clock,
            color: "text-purple-400",
            bg: "bg-purple-400/10",
            border: "border-purple-400/20",
        },
    ];

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {stats.map((stat, i) => {
                const Icon = stat.icon;
                return (
                    <motion.div
                        key={stat.label}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: i * 0.1 }}
                        className={`glass p-6 rounded-2xl border ${stat.border} shadow-lg shadow-black/20 hover:border-white/20 transition-all duration-300 relative overflow-hidden group`}
                    >
                        <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full ${stat.bg} blur-2xl group-hover:scale-150 transition-transform duration-500`} />
                        <div className="flex justify-between items-start mb-4 relative z-10">
                            <div className={`p-3 rounded-xl ${stat.bg} ${stat.color} border ${stat.border}`}>
                                <Icon className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-medium px-2 py-1 rounded-full bg-white/5 text-neutral-400 border border-white/10">
                                {stat.change}
                            </span>
                        </div>
                        <div className="relative z-10">
                            <h4 className="text-3xl font-bold text-white mb-1 tracking-tight">{stat.value}</h4>
                            <p className="text-sm font-medium text-neutral-400">{stat.label}</p>
                        </div>
                    </motion.div>
                );
            })}
        </div>
    );
}
