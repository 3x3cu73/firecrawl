import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { formatDistanceToNow } from "date-fns";
import { Download, RefreshCw, AlertCircle, CheckCircle, Clock, Rows3, X, ChevronDown, ChevronUp, Package, Eye, FileText, Code, Database, RotateCcw } from "lucide-react";
import { cn } from "../lib/utils";
import { motion } from "framer-motion";
import { API_BASE } from "../lib/api";

export interface Job {
    id: string;
    name?: string;
    url: string;
    type: "scrape" | "crawl";
    status: "completed" | "processing" | "failed" | "queued" | "active" | "scraping";
    pagesExtracted: number;
    totalPages?: number;
    failedPages?: number;
    timestamp: string;
    duration?: string;
    error?: string;
    hasData?: boolean;
}

export function JobsTable({ type, limit, expanded = false }: { type: "scrape" | "crawl"; limit?: number; expanded?: boolean }) {
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [detailModal, setDetailModal] = useState<{ open: boolean; data: any; loading: boolean; title: string }>({ open: false, data: null, loading: false, title: "" });
    const [expandedCrawl, setExpandedCrawl] = useState<string | null>(null);
    const [crawlPages, setCrawlPages] = useState<Record<string, any[]>>({});
    const [loadingCrawl, setLoadingCrawl] = useState<string | null>(null);
    const [scrapeResultModal, setScrapeResultModal] = useState<{ open: boolean; page: any; tab: string } | null>(null);
    const [recrawlConfirm, setRecrawlConfirm] = useState<string | null>(null); // jobId that is pending confirm
    const [recrawling, setRecrawling] = useState<string | null>(null); // jobId being recrawled

    const handleRecrawl = async (job: Job) => {
        if (recrawlConfirm !== job.id) {
            setRecrawlConfirm(job.id);
            return;
        }
        setRecrawlConfirm(null);
        setRecrawling(job.id);
        try {
            const res = await fetch(`${API_BASE}/v1/jobs/${job.id}/recrawl`, {
                method: "POST",
                headers: { "Authorization": "Bearer test" }
            });
            const data = await res.json();
            if (res.ok) {
                alert(`✅ Recrawl started! New crawl ID: ${data.id}`);
                // Refresh the jobs list to show the new crawl
                fetchJobs();
            } else {
                alert(`Recrawl failed: ${data.error || 'Unknown error'}`);
            }
        } catch (err: any) {
            alert(`Recrawl failed: ${err.message}`);
        } finally {
            setRecrawling(null);
        }
    };

    const openScrapeResult = (page: any) => {
        // Pick the first available tab
        const data = page.data || {};
        const tab = data.markdown ? "markdown" : data.html ? "html" : data.extract ? "extract" : "raw";
        setScrapeResultModal({ open: true, page, tab });
    };

    const handleRetryChildScrape = async (page: any) => {
        try {
            const res = await fetch(`${API_BASE}/v1/jobs/${page.id}/retry`, {
                method: "POST",
                headers: { "Authorization": "Bearer test" }
            });
            if (res.ok) {
                // Refresh the crawl pages list
                setLoadingCrawl(expandedCrawl);
                const crawlRes = await fetch(`${API_BASE}/v1/jobs/${expandedCrawl}/data?type=crawl`);
                const result = await crawlRes.json();
                if (result.success) {
                    setCrawlPages(prev => ({ ...prev, [expandedCrawl as string]: result.data.pages || [] }));
                }
                setLoadingCrawl(null);
            } else {
                const err = await res.json();
                alert(`Failed to retry: ${err.error || "Unknown error"}`);
            }
        } catch (err) {
            console.error("Failed to retry scrape:", err);
            alert("Network error while retrying");
        }
    };

    const fetchJobs = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/v1/jobs/history?limit=${limit || 100}`);
            const data = await res.json();
            if (data.success) {
                setJobs(data.data.filter((j: Job) => j.type === type));
            }
        } catch (err) {
            console.error("Failed to fetch jobs:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchJobs();
    }, [type, limit]);

    const toggleCrawlExpand = async (crawlId: string) => {
        if (expandedCrawl === crawlId) {
            setExpandedCrawl(null);
            return;
        }
        setExpandedCrawl(crawlId);
        if (!crawlPages[crawlId]) {
            setLoadingCrawl(crawlId);
            try {
                const res = await fetch(`${API_BASE}/v1/jobs/${crawlId}/data?type=crawl`);
                const result = await res.json();
                if (result.success) {
                    setCrawlPages(prev => ({ ...prev, [crawlId]: result.data.pages || [] }));
                }
            } catch (err) {
                console.error("Failed to fetch crawl pages:", err);
            } finally {
                setLoadingCrawl(null);
            }
        }
    };

    const handleViewDetails = async (job: Job) => {
        setDetailModal({ open: true, data: null, loading: true, title: `${job.type === "crawl" ? "Crawl" : "Scrape"} Job: ${job.id.substring(0, 8)}` });
        try {
            const res = await fetch(`${API_BASE}/v1/jobs/${job.id}/data?type=${job.type}`);
            const result = await res.json();
            setDetailModal(prev => ({ ...prev, data: result.success ? result.data : { error: result.error }, loading: false }));
        } catch (err) {
            setDetailModal(prev => ({ ...prev, data: { error: "Failed to fetch" }, loading: false }));
        }
    };

    const handleDownload = async (job: Job) => {
        try {
            const res = await fetch(`${API_BASE}/v1/jobs/${job.id}/data?type=${job.type}`);
            const result = await res.json();
            if (result.success) {
                const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `firecrawl-${job.type}-${job.id.substring(0, 8)}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }
        } catch (err) {
            console.error("Download failed:", err);
        }
    };

    const StatusIcon = ({ status }: { status: string }) => {
        switch (status) {
            case "completed": return <CheckCircle className="w-4 h-4 text-emerald-400" />;
            case "failed": return <AlertCircle className="w-4 h-4 text-red-400" />;
            case "queued": return <Clock className="w-4 h-4 text-neutral-400" />;
            default: return <RefreshCw className="w-4 h-4 text-blue-400 animate-spin" />;
        }
    };

    const getStatusStyle = (status: string) => {
        switch (status) {
            case "completed": return "bg-emerald-400/10 text-emerald-400 border-emerald-400/20";
            case "failed": return "bg-red-400/10 text-red-400 border-red-400/20";
            case "queued": return "bg-neutral-800 text-neutral-400 border-white/10";
            default: return "bg-blue-400/10 text-blue-400 border-blue-400/20";
        }
    };

    const filteredJobs = jobs.filter(j => {
        if (statusFilter !== "all" && j.status !== statusFilter) return false;
        if (searchTerm && !j.url.toLowerCase().includes(searchTerm.toLowerCase()) && !j.id.includes(searchTerm)) return false;
        return true;
    });

    return (
        <>
            <div className={cn("w-full overflow-x-auto", expanded ? "min-h-[500px]" : "")}>
                {expanded && (
                    <div className="flex justify-between items-center mb-6">
                        <div className="flex gap-2">
                            <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                                placeholder={`Search ${type} jobs by URL or ID...`}
                                className="px-4 py-2 bg-black/20 border border-white/10 rounded-lg text-sm w-72 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all text-white placeholder:text-neutral-500" />
                            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
                                className="px-4 py-2 bg-black/20 border border-white/10 rounded-lg text-sm focus:outline-none focus:border-primary/50 text-white [&>option]:bg-neutral-900">
                                <option value="all">All Statuses</option>
                                <option value="completed">Completed</option>
                                <option value="active">Active</option>
                                <option value="failed">Failed</option>
                            </select>
                        </div>
                        <button onClick={fetchJobs} className="flex items-center gap-2 px-4 py-2 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/20 rounded-lg text-sm font-medium transition-colors">
                            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} /> Refresh
                        </button>
                    </div>
                )}

                {loading ? (
                    <div className="space-y-2">
                        {[...Array(limit || 5)].map((_, i) => <div key={i} className="h-12 bg-white/5 rounded animate-pulse" />)}
                    </div>
                ) : filteredJobs.length === 0 ? (
                    <div className="py-12 text-center text-neutral-500">No {type} jobs found.</div>
                ) : (
                    <table className="w-full text-sm text-left whitespace-nowrap">
                        <thead className="text-xs text-neutral-400 uppercase bg-black/20 border-y border-white/5">
                            <tr>
                                {type === "crawl" && <th className="px-2 py-4 w-8"></th>}
                                <th className="px-4 py-4 font-semibold">Job ID</th>
                                <th className="px-4 py-4 font-semibold">{type === "crawl" ? "Origin URL" : "Target URL"}</th>
                                <th className="px-4 py-4 font-semibold">Status</th>
                                <th className="px-4 py-4 font-semibold">Pages</th>
                                <th className="px-4 py-4 font-semibold">Started</th>
                                <th className="px-4 py-4 font-semibold text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {filteredJobs.map((job, idx) => (
                                <>
                                    <motion.tr key={job.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
                                        className={cn("hover:bg-white/[0.02] transition-colors group", type === "crawl" && "cursor-pointer")}
                                        onClick={() => type === "crawl" && toggleCrawlExpand(job.id)}>
                                        {type === "crawl" && (
                                            <td className="px-2 py-4 text-neutral-400">
                                                {expandedCrawl === job.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                            </td>
                                        )}
                                        <td className="px-4 py-4 font-mono text-neutral-300">{job.id.substring(0, 8)}</td>
                                        <td className="px-4 py-4 text-white max-w-[200px] sm:max-w-xs truncate">
                                            {job.name && <div className="text-xs text-primary font-semibold mb-1 uppercase tracking-wider">{job.name}</div>}
                                            <a href={job.url} target="_blank" rel="noopener noreferrer" className="font-medium hover:text-primary transition-colors" onClick={e => e.stopPropagation()}>
                                                {job.url}
                                            </a>
                                        </td>
                                        <td className="px-4 py-4">
                                            <div className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border", getStatusStyle(job.status))}>
                                                <StatusIcon status={job.status} />
                                                <span className="capitalize">{job.status}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-4 text-neutral-300">
                                            {type === "crawl" ? (
                                                <div className="flex items-center gap-2">
                                                    <span className="text-emerald-400 font-medium">{job.pagesExtracted}</span>
                                                    {job.failedPages ? <span className="text-red-400/70 text-xs">({job.failedPages} failed)</span> : null}
                                                    <span className="text-neutral-500">/ {job.totalPages || 0} total</span>
                                                </div>
                                            ) : (
                                                <>{job.pagesExtracted} <span className="text-neutral-500">{job.pagesExtracted === 1 ? "page" : "pages"}</span></>
                                            )}
                                        </td>
                                        <td className="px-4 py-4 text-neutral-400">
                                            {formatDistanceToNow(new Date(job.timestamp), { addSuffix: true })}
                                            <div className="text-xs text-neutral-500 mt-1">{job.duration && `Took ${job.duration}`}</div>
                                        </td>
                                        <td className="px-4 py-4 text-right">
                                            <div className="flex justify-end gap-2 opacity-100 lg:opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                                                {type === "crawl" && (
                                                    <button onClick={() => handleRecrawl(job)}
                                                        className={cn(
                                                            "p-1.5 rounded transition-colors text-xs flex items-center gap-1.5 font-medium border border-transparent",
                                                            recrawlConfirm === job.id
                                                                ? "bg-red-500/10 text-red-500 hover:bg-red-500/20 border-red-500/20 px-3"
                                                                : "bg-primary/10 text-primary hover:text-white hover:bg-primary/30",
                                                            recrawling === job.id && "opacity-50 cursor-wait"
                                                        )}
                                                        disabled={recrawling === job.id}
                                                        title="Recrawl this job with same settings">
                                                        <RotateCcw className={cn("w-4 h-4", recrawling === job.id && "animate-spin")} />
                                                        {recrawlConfirm === job.id ? "Click to confirm" : ""}
                                                    </button>
                                                )}
                                                <button onClick={() => handleViewDetails(job)} className="p-1.5 text-neutral-400 hover:text-white hover:bg-white/10 rounded transition-colors" title="View details">
                                                    <Rows3 className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => handleDownload(job)}
                                                    disabled={job.pagesExtracted === 0}
                                                    className="p-1.5 text-primary hover:text-white hover:bg-primary/20 rounded border border-transparent hover:border-primary/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                                    title={type === "crawl" ? "Download all scraped pages (JSON)" : "Download JSON"}>
                                                    {type === "crawl" ? <Package className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                                                </button>
                                            </div>
                                        </td>
                                    </motion.tr>

                                    {/* Expanded child scrapes for crawl jobs */}
                                    {type === "crawl" && expandedCrawl === job.id && (
                                        <tr key={`${job.id}-expand`}>
                                            <td colSpan={7} className="p-0">
                                                <div className="bg-white/[0.02] border-y border-white/5">
                                                    <div className="px-6 py-3 flex items-center justify-between border-b border-white/5">
                                                        <span className="text-xs text-neutral-400 font-medium uppercase tracking-wider">
                                                            Child Scrape Pages ({job.pagesExtracted} completed / {job.totalPages || 0} total)
                                                        </span>
                                                        <button onClick={(e) => { e.stopPropagation(); handleDownload(job); }}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/20 rounded-lg text-xs font-medium transition-colors">
                                                            <Package className="w-3.5 h-3.5" /> Download All Pages
                                                        </button>
                                                    </div>
                                                    {loadingCrawl === job.id ? (
                                                        <div className="px-6 py-6 flex items-center justify-center">
                                                            <RefreshCw className="w-5 h-5 text-primary animate-spin" />
                                                            <span className="ml-2 text-neutral-400 text-sm">Loading child scrapes...</span>
                                                        </div>
                                                    ) : (crawlPages[job.id] || []).length === 0 ? (
                                                        <div className="px-6 py-6 text-center text-neutral-500 text-sm">No child scrapes found.</div>
                                                    ) : (
                                                        <div className="max-h-80 overflow-y-auto">
                                                            <table className="w-full text-sm">
                                                                <thead className="text-xs text-neutral-500 uppercase bg-black/10 sticky top-0">
                                                                    <tr>
                                                                        <th className="px-6 py-2 text-left">URL</th>
                                                                        <th className="px-4 py-2 text-left">Status</th>
                                                                        <th className="px-4 py-2 text-left">Completed</th>
                                                                        <th className="px-4 py-2 text-left">Error / Data</th>
                                                                        <th className="px-4 py-2 text-right">Actions</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-white/[0.03]">
                                                                    {(crawlPages[job.id] || []).map((page: any) => {
                                                                        const errorCode = page.error ? page.error.split("|")[0] : null;
                                                                        const errorDetail = page.error ? (page.error.includes('"message":"') ? page.error.match(/"message":"([^"]+)"/)?.[1] : page.error.split("|")[0]) : null;
                                                                        return (
                                                                            <tr key={page.id} className="hover:bg-white/[0.02]">
                                                                                <td className="px-6 py-2.5 text-white max-w-xs truncate">
                                                                                    <a href={page.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                                                                                        {page.url || "N/A"}
                                                                                    </a>
                                                                                </td>
                                                                                <td className="px-4 py-2.5">
                                                                                    <div className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border", getStatusStyle(page.status))}>
                                                                                        <StatusIcon status={page.status} />
                                                                                        <span className="capitalize">{page.status}</span>
                                                                                    </div>
                                                                                </td>
                                                                                <td className="px-4 py-2.5 text-neutral-400 text-xs">
                                                                                    {page.completedAt ? formatDistanceToNow(new Date(page.completedAt), { addSuffix: true }) : "—"}
                                                                                </td>
                                                                                <td className="px-4 py-2.5">
                                                                                    {page.data ? (
                                                                                        <span className="text-xs text-emerald-400">✓ Has data</span>
                                                                                    ) : page.error ? (
                                                                                        <div className="group relative">
                                                                                            <span className="text-xs text-red-400 font-mono cursor-help">✗ {errorCode}</span>
                                                                                            <div className="hidden group-hover:block absolute bottom-full left-0 mb-1 z-50 max-w-md">
                                                                                                <div className="bg-neutral-800 border border-red-500/20 rounded-lg p-3 shadow-xl text-xs text-red-300 font-mono break-all max-h-40 overflow-y-auto">
                                                                                                    {errorDetail || page.error}
                                                                                                </div>
                                                                                            </div>
                                                                                        </div>
                                                                                    ) : (
                                                                                        <span className="text-xs text-neutral-500">No data</span>
                                                                                    )}
                                                                                </td>
                                                                                <td className="px-4 py-2.5 text-right">
                                                                                    <div className="flex items-center justify-end gap-1.5">
                                                                                        {page.data && (
                                                                                            <button onClick={(e) => { e.stopPropagation(); openScrapeResult(page); }}
                                                                                                className="p-1.5 text-emerald-400 hover:text-white hover:bg-emerald-400/10 rounded transition-colors"
                                                                                                title="View scraped result">
                                                                                                <Eye className="w-3.5 h-3.5" />
                                                                                            </button>
                                                                                        )}
                                                                                        {page.status === 'failed' && (
                                                                                            <button onClick={(e) => { e.stopPropagation(); handleRetryChildScrape(page); }} className="px-2 py-1 text-xs bg-primary/20 hover:bg-primary/30 text-primary border border-primary/20 rounded transition-colors">
                                                                                                Retry Scrape
                                                                                            </button>
                                                                                        )}
                                                                                    </div>
                                                                                </td>
                                                                            </tr>
                                                                        );
                                                                    })}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr >
                                    )}
                                </>
                            ))}
                        </tbody>
                    </table>
                )}

                {!expanded && jobs.length > 0 && (
                    <div className="mt-4 text-center">
                        <span className="text-sm text-neutral-500">{jobs.length} {type} jobs shown</span>
                    </div>
                )}
            </div >

            {/* Detail Modal - rendered via portal to fix viewport centering */}
            {
                detailModal.open && createPortal(
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                            className="bg-neutral-900 border border-white/10 rounded-2xl p-6 w-full max-w-3xl shadow-2xl max-h-[80vh] flex flex-col">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-xl font-bold text-white">{detailModal.title}</h3>
                                <button onClick={() => setDetailModal({ open: false, data: null, loading: false, title: "" })} className="p-1.5 text-neutral-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <div className="overflow-y-auto flex-1">
                                {detailModal.loading ? (
                                    <div className="flex items-center justify-center py-12"><RefreshCw className="w-6 h-6 text-primary animate-spin" /></div>
                                ) : (
                                    <pre className="text-sm text-neutral-300 bg-black/40 rounded-lg p-4 overflow-x-auto border border-white/5 font-mono">
                                        {JSON.stringify(detailModal.data, null, 2)}
                                    </pre>
                                )}
                            </div>
                        </motion.div>
                    </div>,
                    document.body)
            }

            {/* Scrape Result Modal */}
            {scrapeResultModal?.open && createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setScrapeResultModal(null)}>
                    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                        className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col overflow-hidden max-h-[85vh]"
                        onClick={e => e.stopPropagation()}>
                        {/* Header */}
                        <div className="px-6 py-4 border-b border-white/10 flex items-start justify-between bg-white/[0.02] shrink-0">
                            <div className="min-w-0 flex-1 mr-4">
                                <h3 className="text-base font-bold text-white flex items-center gap-2">
                                    <Eye className="w-4 h-4 text-emerald-400 shrink-0" /> Scrape Result
                                </h3>
                                <a href={scrapeResultModal.page.url} target="_blank" rel="noopener noreferrer"
                                    className="text-xs text-neutral-400 hover:text-primary transition-colors truncate block mt-0.5">
                                    {scrapeResultModal.page.url}
                                </a>
                            </div>
                            <button onClick={() => setScrapeResultModal(null)} className="text-neutral-500 hover:text-white transition-colors shrink-0">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        {/* Tabs */}
                        {(() => {
                            const d = scrapeResultModal.page.data || {};
                            const tabs = [
                                { id: "markdown", label: "Markdown", icon: <FileText className="w-3.5 h-3.5" />, content: d.markdown, available: !!d.markdown },
                                { id: "html", label: "HTML", icon: <Code className="w-3.5 h-3.5" />, content: d.html, available: !!d.html },
                                { id: "extract", label: "Extract", icon: <Database className="w-3.5 h-3.5" />, content: typeof d.extract === 'object' ? JSON.stringify(d.extract, null, 2) : d.extract, available: !!d.extract },
                                { id: "raw", label: "Raw JSON", icon: <Database className="w-3.5 h-3.5" />, content: JSON.stringify(d, null, 2), available: true },
                            ].filter(t => t.available);
                            const active = tabs.find(t => t.id === scrapeResultModal.tab) || tabs[0];
                            return (
                                <>
                                    <div className="flex gap-1 px-6 pt-3 shrink-0 border-b border-white/5">
                                        {tabs.map(tab => (
                                            <button key={tab.id}
                                                onClick={() => setScrapeResultModal(prev => prev ? { ...prev, tab: tab.id } : null)}
                                                className={cn("flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t-lg transition-colors -mb-px border-b-2",
                                                    tab.id === scrapeResultModal.tab
                                                        ? "text-primary border-primary bg-primary/10"
                                                        : "text-neutral-400 border-transparent hover:text-white hover:bg-white/5"
                                                )}>
                                                {tab.icon} {tab.label}
                                            </button>
                                        ))}
                                        {/* Word count / char count */}
                                        {active?.content && (
                                            <span className="ml-auto text-xs text-neutral-500 self-center pb-1">
                                                {active.content.length.toLocaleString()} chars
                                            </span>
                                        )}
                                    </div>
                                    <div className="overflow-y-auto flex-1 p-4">
                                        {active?.id === "markdown" ? (
                                            <div className="prose prose-invert prose-sm max-w-none text-neutral-300 bg-black/20 rounded-xl p-4 text-sm leading-relaxed whitespace-pre-wrap font-mono">
                                                {active.content}
                                            </div>
                                        ) : (
                                            <pre className="text-xs text-neutral-300 bg-black/40 rounded-xl p-4 overflow-x-auto border border-white/5 font-mono whitespace-pre-wrap break-all">
                                                {active?.content || "No content"}
                                            </pre>
                                        )}
                                    </div>
                                </>
                            );
                        })()}
                    </motion.div>
                </div>,
                document.body
            )}

        </>
    );
}
