import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Code2, Copy, Trash2, Plus, Play, Layers, RefreshCw, X, Settings2, Edit3, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "../lib/utils";
import { API_BASE } from "../lib/api";

export interface Template {
    id: string;
    name: string;
    type: "scrape" | "crawl";
    description: string;
    config: Record<string, any>;
    createdAt?: string;
}

// --- All Firecrawl parameters ---
const FORMATS = [
    { value: "markdown", label: "Markdown", desc: "Clean markdown output" },
    { value: "html", label: "HTML", desc: "Parsed HTML content" },
    { value: "rawHtml", label: "Raw HTML", desc: "Unmodified raw HTML" },
    { value: "links", label: "Links", desc: "Extract all links" },
    { value: "screenshot", label: "Screenshot", desc: "Page screenshot" },
    { value: "screenshot@fullPage", label: "Full Screenshot", desc: "Full-page screenshot" },
    { value: "json", label: "JSON (LLM)", desc: "Structured data via LLM" },
    { value: "extract", label: "Extract", desc: "LLM extraction with schema" },
    { value: "summary", label: "Summary", desc: "AI-generated summary" },
    { value: "changeTracking", label: "Change Tracking", desc: "Track page changes" },
    { value: "branding", label: "Branding", desc: "Brand info extraction" },
];

const PROXY_OPTIONS = [
    { value: "basic", label: "Basic", desc: "Standard proxy" },
    { value: "stealth", label: "Stealth", desc: "Anti-detection proxy" },
    { value: "enhanced", label: "Enhanced", desc: "Premium residential proxy" },
    { value: "auto", label: "Auto", desc: "Automatic selection" },
];

// --- Section component ---
function Section({ title, desc, children, defaultOpen = true }: { title: string; desc?: string; children: React.ReactNode; defaultOpen?: boolean }) {
    const [open, setOpen] = useState(defaultOpen);
    return (
        <div className="border border-white/10 rounded-xl overflow-hidden">
            <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-3 bg-white/[0.02] hover:bg-white/[0.04] transition-colors text-left">
                <div>
                    <span className="font-medium text-white text-sm">{title}</span>
                    {desc && <span className="text-xs text-neutral-500 ml-2">{desc}</span>}
                </div>
                {open ? <ChevronUp className="w-4 h-4 text-neutral-400" /> : <ChevronDown className="w-4 h-4 text-neutral-400" />}
            </button>
            {open && <div className="px-4 py-4 space-y-4 border-t border-white/5">{children}</div>}
        </div>
    );
}

// --- Toggle chip ---
function ToggleChip({ label, desc, active, onClick }: { label: string; desc: string; active: boolean; onClick: () => void }) {
    return (
        <button type="button" onClick={onClick} className={cn(
            "px-3 py-2 rounded-lg border text-xs font-medium transition-all text-left",
            active ? "bg-primary/20 border-primary/40 text-primary ring-1 ring-primary/20" : "bg-white/[0.02] border-white/10 text-neutral-400 hover:border-white/20 hover:text-neutral-300"
        )}>
            <div>{label}</div>
            <div className="text-[10px] opacity-60 mt-0.5">{desc}</div>
        </button>
    );
}

// --- Toggle switch ---
function Toggle({ label, desc, checked, onChange }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <label className="flex items-center justify-between py-1.5 cursor-pointer group">
            <div>
                <span className="text-sm text-neutral-300 group-hover:text-white transition-colors">{label}</span>
                {desc && <p className="text-xs text-neutral-500 mt-0.5">{desc}</p>}
            </div>
            <button type="button" onClick={() => onChange(!checked)} className={cn(
                "relative w-10 h-5 rounded-full transition-colors flex-shrink-0",
                checked ? "bg-primary" : "bg-neutral-700"
            )}>
                <span className={cn("absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform shadow-sm", checked && "translate-x-5")} />
            </button>
        </label>
    );
}

// --- Number input ---
function NumberInput({ label, desc, value, onChange, min, max, placeholder, unit }: { label: string; desc?: string; value: number | undefined; onChange: (v: number | undefined) => void; min?: number; max?: number; placeholder?: string; unit?: string }) {
    return (
        <div>
            <label className="block text-sm text-neutral-300 mb-1">{label}{desc && <span className="text-xs text-neutral-500 ml-2">{desc}</span>}</label>
            <div className="flex items-center gap-2">
                <input type="number" value={value ?? ""} onChange={e => onChange(e.target.value ? Number(e.target.value) : undefined)}
                    min={min} max={max} placeholder={placeholder}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50" />
                {unit && <span className="text-xs text-neutral-500 flex-shrink-0">{unit}</span>}
            </div>
        </div>
    );
}

// --- Text list input ---
function ListInput({ label, desc, values, onChange, placeholder }: { label: string; desc?: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
    const [draft, setDraft] = useState("");
    return (
        <div>
            <label className="block text-sm text-neutral-300 mb-1">{label}{desc && <span className="text-xs text-neutral-500 ml-2">{desc}</span>}</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
                {values.map((v, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-2 py-1 bg-white/5 border border-white/10 rounded text-xs text-neutral-300">
                        {v} <button type="button" onClick={() => onChange(values.filter((_, j) => j !== i))} className="text-neutral-500 hover:text-red-400">×</button>
                    </span>
                ))}
            </div>
            <div className="flex gap-2">
                <input type="text" value={draft} onChange={e => setDraft(e.target.value)} placeholder={placeholder}
                    onKeyDown={e => { if (e.key === "Enter" && draft.trim()) { onChange([...values, draft.trim()]); setDraft(""); e.preventDefault(); } }}
                    className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-primary/50" />
                <button type="button" onClick={() => { if (draft.trim()) { onChange([...values, draft.trim()]); setDraft(""); } }}
                    className="px-3 py-1.5 text-xs font-medium bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 text-neutral-300">Add</button>
            </div>
        </div>
    );
}

// ========= Template Config Builder =========
function TemplateConfigBuilder({ type, config, onChange }: { type: "scrape" | "crawl"; config: Record<string, any>; onChange: (c: Record<string, any>) => void }) {
    const scrapeOpts = type === "crawl" ? (config.scrapeOptions || {}) : config;
    const setScrapeOpt = (key: string, val: any) => {
        if (type === "crawl") {
            onChange({ ...config, scrapeOptions: { ...scrapeOpts, [key]: val } });
        } else {
            onChange({ ...config, [key]: val });
        }
    };
    const removeScrapeOpt = (key: string) => {
        const newOpts = { ...scrapeOpts };
        delete newOpts[key];
        if (type === "crawl") {
            onChange({ ...config, scrapeOptions: newOpts });
        } else {
            onChange(newOpts);
        }
    };

    const formats: string[] = scrapeOpts.formats || ["markdown"];
    const toggleFormat = (fmt: string) => {
        if (fmt === "screenshot" && formats.includes("screenshot@fullPage")) return;
        if (fmt === "screenshot@fullPage" && formats.includes("screenshot")) return;
        const newFmts = formats.includes(fmt) ? formats.filter(f => f !== fmt) : [...formats, fmt];
        setScrapeOpt("formats", newFmts.length > 0 ? newFmts : ["markdown"]);
    };

    return (
        <div className="space-y-4">
            {/* Crawl-specific options */}
            {type === "crawl" && (
                <Section title="Crawl Settings" desc="Spider configuration">
                    <div className="mb-4">
                        <label className="block text-xs font-medium text-neutral-400 mb-1">Crawl Name / Tag</label>
                        <input type="text" value={config.name || ""} onChange={e => onChange({ ...config, name: e.target.value })}
                            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-primary/50"
                            placeholder="e.g., Weekly Marketing Scrape" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <NumberInput label="Page Limit" desc="Max pages to crawl" value={config.limit} onChange={v => onChange({ ...config, limit: v })} min={1} max={10000} placeholder="10000" />
                        <NumberInput label="Max Depth" desc="Link depth from seed" value={config.maxDepth} onChange={v => onChange({ ...config, maxDepth: v })} min={1} max={100} placeholder="10" />
                        <NumberInput label="Discovery Depth" value={config.maxDiscoveryDepth} onChange={v => onChange({ ...config, maxDiscoveryDepth: v })} min={1} placeholder="Unlimited" />
                        <NumberInput label="Delay" desc="ms between requests" value={config.delay} onChange={v => onChange({ ...config, delay: v })} min={0} unit="ms" placeholder="0" />
                    </div>
                    <ListInput label="Include Paths" desc="Only crawl matching paths (glob)" values={config.includePaths || []} onChange={v => onChange({ ...config, includePaths: v })} placeholder="/blog/*, /docs/*" />
                    <ListInput label="Exclude Paths" desc="Skip matching paths (glob)" values={config.excludePaths || []} onChange={v => onChange({ ...config, excludePaths: v })} placeholder="/admin/*, /login*" />
                    <div className="grid grid-cols-2 gap-x-6">
                        <Toggle label="Crawl Entire Domain" checked={config.crawlEntireDomain || false} onChange={v => onChange({ ...config, crawlEntireDomain: v })} />
                        <Toggle label="Allow External Links" checked={config.allowExternalLinks || false} onChange={v => onChange({ ...config, allowExternalLinks: v })} />
                        <Toggle label="Allow Subdomains" checked={config.allowSubdomains || false} onChange={v => onChange({ ...config, allowSubdomains: v })} />
                        <Toggle label="Ignore robots.txt" checked={config.ignoreRobotsTxt || false} onChange={v => onChange({ ...config, ignoreRobotsTxt: v })} />
                        <Toggle label="Ignore Sitemap" checked={config.ignoreSitemap || false} onChange={v => onChange({ ...config, ignoreSitemap: v })} />
                        <Toggle label="Deduplicate URLs" checked={config.deduplicateSimilarURLs !== false} onChange={v => onChange({ ...config, deduplicateSimilarURLs: v })} />
                        <Toggle label="Ignore Query Params" checked={config.ignoreQueryParameters || false} onChange={v => onChange({ ...config, ignoreQueryParameters: v })} />
                    </div>
                </Section>
            )}

            {/* Output Formats */}
            <Section title="Output Formats" desc="What data to extract">
                <div className="grid grid-cols-3 gap-2">
                    {FORMATS.map(f => (
                        <ToggleChip key={f.value} label={f.label} desc={f.desc} active={formats.includes(f.value)} onClick={() => toggleFormat(f.value)} />
                    ))}
                </div>
            </Section>

            {/* JSON / Extract Options - shown when json or extract format is selected */}
            {(formats.includes("json") || formats.includes("extract")) && (
                <Section title="LLM Extraction Options" desc="Configure AI-powered structured data extraction">
                    <div>
                        <label className="block text-sm text-neutral-300 mb-1">Extraction Prompt</label>
                        <textarea
                            value={scrapeOpts.jsonOptions?.prompt || scrapeOpts.extract?.prompt || ""}
                            onChange={e => {
                                const opts = formats.includes("json")
                                    ? { ...(scrapeOpts.jsonOptions || {}), prompt: e.target.value }
                                    : { ...(scrapeOpts.extract || {}), prompt: e.target.value };
                                setScrapeOpt(formats.includes("json") ? "jsonOptions" : "extract", opts);
                            }}
                            rows={3}
                            placeholder="e.g. Extract all product names, prices, and descriptions..."
                            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 resize-none"
                        />
                    </div>
                    <div>
                        <label className="block text-sm text-neutral-300 mb-1">JSON Schema <span className="text-xs text-neutral-500">(optional, for structured output)</span></label>
                        <textarea
                            value={(() => {
                                const schema = scrapeOpts.jsonOptions?.schema || scrapeOpts.extract?.schema;
                                return schema ? JSON.stringify(schema, null, 2) : "";
                            })()}
                            onChange={e => {
                                try {
                                    const parsed = e.target.value ? JSON.parse(e.target.value) : undefined;
                                    const key = formats.includes("json") ? "jsonOptions" : "extract";
                                    const opts = { ...(scrapeOpts[key] || {}), schema: parsed };
                                    setScrapeOpt(key, opts);
                                } catch { /* ignore parse errors while typing */ }
                            }}
                            rows={4}
                            placeholder='{"type":"object","properties":{"title":{"type":"string"}}}'
                            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-primary/50 font-mono resize-none"
                        />
                    </div>
                </Section>
            )}

            {/* Page Loading */}
            <Section title="Page Loading" desc="Wait times and timeouts" defaultOpen={false}>
                <div className="grid grid-cols-2 gap-4">
                    <NumberInput label="Wait For" desc="Wait before scraping" value={scrapeOpts.waitFor || undefined} onChange={v => setScrapeOpt("waitFor", v || 0)} min={0} max={60000} unit="ms" placeholder="0" />
                    <NumberInput label="Timeout" desc="Max total wait" value={scrapeOpts.timeout || undefined} onChange={v => v ? setScrapeOpt("timeout", v) : removeScrapeOpt("timeout")} min={1000} unit="ms" placeholder="30000" />
                </div>
            </Section>

            {/* Content Filtering */}
            <Section title="Content Filtering" desc="Control what content is included" defaultOpen={false}>
                <div className="grid grid-cols-2 gap-x-6">
                    <Toggle label="Only Main Content" desc="Strip nav, footer, ads" checked={scrapeOpts.onlyMainContent !== false} onChange={v => setScrapeOpt("onlyMainContent", v)} />
                    <Toggle label="Only Clean Content" desc="Extra content cleaning" checked={scrapeOpts.onlyCleanContent || false} onChange={v => setScrapeOpt("onlyCleanContent", v)} />
                    <Toggle label="Remove Base64 Images" desc="Strip inline images" checked={scrapeOpts.removeBase64Images !== false} onChange={v => setScrapeOpt("removeBase64Images", v)} />
                    <Toggle label="Mobile Mode" desc="Emulate mobile device" checked={scrapeOpts.mobile || false} onChange={v => setScrapeOpt("mobile", v)} />
                </div>
                <ListInput label="Include Tags" desc="CSS selectors to keep" values={scrapeOpts.includeTags || []} onChange={v => v.length > 0 ? setScrapeOpt("includeTags", v) : removeScrapeOpt("includeTags")} placeholder="article, .main-content" />
                <ListInput label="Exclude Tags" desc="CSS selectors to remove" values={scrapeOpts.excludeTags || []} onChange={v => v.length > 0 ? setScrapeOpt("excludeTags", v) : removeScrapeOpt("excludeTags")} placeholder="nav, footer, .sidebar" />
            </Section>

            {/* Network & Proxy */}
            <Section title="Network & Proxy" desc="Connection and proxy settings" defaultOpen={false}>
                <div>
                    <label className="block text-sm text-neutral-300 mb-2">Proxy Mode</label>
                    <div className="grid grid-cols-4 gap-2">
                        {PROXY_OPTIONS.map(p => (
                            <ToggleChip key={p.value} label={p.label} desc={p.desc}
                                active={(scrapeOpts.proxy || "basic") === p.value}
                                onClick={() => setScrapeOpt("proxy", p.value)} />
                        ))}
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-x-6">
                    <Toggle label="Skip TLS Verification" desc="Ignore SSL cert errors" checked={scrapeOpts.skipTlsVerification || false} onChange={v => setScrapeOpt("skipTlsVerification", v)} />
                    <Toggle label="Block Ads" desc="Block ad scripts" checked={scrapeOpts.blockAds !== false} onChange={v => setScrapeOpt("blockAds", v)} />
                    <Toggle label="Fast Mode" desc="Skip heavy resources" checked={scrapeOpts.fastMode || false} onChange={v => setScrapeOpt("fastMode", v)} />
                    <Toggle label="Parse PDF" desc="Extract text from PDFs" checked={scrapeOpts.parsePDF !== false} onChange={v => setScrapeOpt("parsePDF", v)} />
                </div>
            </Section>

            {/* Headers */}
            <Section title="Custom Headers" desc="HTTP headers sent with requests" defaultOpen={false}>
                <HeadersEditor headers={scrapeOpts.headers || {}} onChange={h => Object.keys(h).length > 0 ? setScrapeOpt("headers", h) : removeScrapeOpt("headers")} />
            </Section>

            {/* Config Preview */}
            <Section title="Config Preview" desc="Generated JSON payload" defaultOpen={false}>
                <pre className="text-xs text-neutral-400 bg-black/40 rounded-lg p-3 border border-white/5 font-mono overflow-x-auto max-h-48 overflow-y-auto">
                    {JSON.stringify(config, null, 2)}
                </pre>
            </Section>
        </div>
    );
}

function HeadersEditor({ headers, onChange }: { headers: Record<string, string>; onChange: (h: Record<string, string>) => void }) {
    const [key, setKey] = useState("");
    const [val, setVal] = useState("");
    const entries = Object.entries(headers);
    return (
        <div>
            {entries.map(([k, v]) => (
                <div key={k} className="flex items-center gap-2 mb-1.5">
                    <span className="text-xs font-mono text-primary bg-primary/10 px-2 py-1 rounded">{k}</span>
                    <span className="text-xs text-neutral-400 flex-1 truncate">{v}</span>
                    <button type="button" onClick={() => { const h = { ...headers }; delete h[k]; onChange(h); }} className="text-neutral-500 hover:text-red-400 text-xs">×</button>
                </div>
            ))}
            <div className="flex gap-2">
                <input type="text" value={key} onChange={e => setKey(e.target.value)} placeholder="Header name" className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-primary/50" />
                <input type="text" value={val} onChange={e => setVal(e.target.value)} placeholder="Value" className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-primary/50" />
                <button type="button" onClick={() => { if (key.trim()) { onChange({ ...headers, [key.trim()]: val }); setKey(""); setVal(""); } }}
                    className="px-3 py-1.5 text-xs font-medium bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 text-neutral-300">Add</button>
            </div>
        </div>
    );
}


// ========= Main TemplatesView =========
export function TemplatesView() {
    const [templates, setTemplates] = useState<Template[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [runModal, setRunModal] = useState<{ open: boolean; template: Template | null; url: string; running: boolean; result: any }>({ open: false, template: null, url: "", running: false, result: null });

    const [formData, setFormData] = useState({
        name: "", description: "", type: "scrape" as "scrape" | "crawl", config: {} as Record<string, any>,
    });

    const fetchTemplates = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/v1/templates`);
            const data = await res.json();
            if (data.success) setTemplates(data.data || []);
        } catch (err) { console.error("Failed to fetch templates:", err); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchTemplates(); }, []);

    const openCreateModal = () => {
        setEditingTemplate(null);
        setFormData({ name: "", description: "", type: "scrape", config: { formats: ["markdown"], onlyMainContent: true, waitFor: 1000 } });
        setIsModalOpen(true);
    };

    const openEditModal = (t: Template) => {
        setEditingTemplate(t);
        setFormData({ name: t.name, description: t.description, type: t.type, config: { ...t.config } });
        setIsModalOpen(true);
    };

    const handleSaveTemplate = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const isEdit = !!editingTemplate;
            const url = isEdit ? `${API_BASE}/v1/templates/${editingTemplate!.id}` : `${API_BASE}/v1/templates`;
            const res = await fetch(url, {
                method: isEdit ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });
            const data = await res.json();
            if (data.success) { await fetchTemplates(); setIsModalOpen(false); }
        } catch (err) { console.error("Save template failed:", err); }
        finally { setIsSubmitting(false); }
    };

    const handleDelete = async (id: string) => {
        try { await fetch(`${API_BASE}/v1/templates/${id}`, { method: "DELETE" }); await fetchTemplates(); } catch (err) { console.error(err); }
    };

    const handleDuplicate = async (t: Template) => {
        try {
            await fetch(`${API_BASE}/v1/templates`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: `${t.name} (Copy)`, description: t.description, type: t.type, config: t.config }),
            });
            await fetchTemplates();
        } catch (err) { console.error(err); }
    };

    const handleRunTemplate = async () => {
        if (!runModal.template || !runModal.url) return;
        setRunModal(prev => ({ ...prev, running: true, result: null }));
        try {
            const t = runModal.template;
            const endpoint = t.type === "crawl" ? "/v1/crawl" : "/v1/scrape";
            const payload = t.type === "crawl"
                ? { url: runModal.url, ...t.config }
                : { url: runModal.url, ...t.config };
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            setRunModal(prev => ({ ...prev, result: data, running: false }));
        } catch (err: any) {
            setRunModal(prev => ({ ...prev, result: { success: false, error: err.message }, running: false }));
        }
    };

    return (
        <>
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-bold text-white">Saved Templates</h2>
                        <p className="text-neutral-400 mt-1">Reusable configurations for recurring scraping and crawling jobs.</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={fetchTemplates} className="p-2.5 text-neutral-400 hover:text-white hover:bg-white/10 rounded-lg border border-white/10 transition-colors">
                            <RefreshCw className={cn("w-5 h-5", loading && "animate-spin")} />
                        </button>
                        <button onClick={openCreateModal}
                            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground font-medium rounded-lg hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20">
                            <Plus className="w-5 h-5" /> New Template
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {[...Array(3)].map((_, i) => <div key={i} className="h-48 bg-white/5 rounded-xl animate-pulse" />)}
                    </div>
                ) : templates.length === 0 ? (
                    <div className="glass rounded-xl p-12 text-center border border-white/[0.05]">
                        <Layers className="w-12 h-12 mx-auto text-neutral-600 mb-4" />
                        <p className="text-neutral-400">No templates found. Create one to get started!</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {templates.map((template, idx) => (
                            <motion.div key={template.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
                                className="glass rounded-xl p-5 border border-white/[0.05] hover:border-white/10 transition-all group relative">
                                <div className="flex items-start justify-between mb-3">
                                    <div className="p-2 rounded-lg bg-primary/10 text-primary"><Code2 className="w-5 h-5" /></div>
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button onClick={() => openEditModal(template)} className="p-1.5 text-neutral-400 hover:text-primary hover:bg-primary/10 rounded transition-colors" title="Edit"><Edit3 className="w-4 h-4" /></button>
                                        <button onClick={() => handleDuplicate(template)} className="p-1.5 text-neutral-400 hover:text-blue-400 hover:bg-blue-400/10 rounded transition-colors" title="Duplicate"><Copy className="w-4 h-4" /></button>
                                        <button onClick={() => handleDelete(template.id)} className="p-1.5 text-neutral-400 hover:text-red-400 hover:bg-red-400/10 rounded transition-colors" title="Delete"><Trash2 className="w-4 h-4" /></button>
                                    </div>
                                </div>
                                <h3 className="font-semibold text-white text-lg mb-1">{template.name}</h3>
                                <p className="text-sm text-neutral-400 mb-6 h-10 line-clamp-2">{template.description}</p>
                                <div className="flex items-center justify-between pt-4 border-t border-white/10">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-medium px-2 py-1 rounded bg-black/30 border border-white/5 text-neutral-300 capitalize">{template.type}</span>
                                        <span className="text-xs text-neutral-500">{(template.config?.formats || template.config?.scrapeOptions?.formats || []).length} formats</span>
                                    </div>
                                    <button onClick={() => setRunModal({ open: true, template, url: "", running: false, result: null })}
                                        className="flex items-center gap-1.5 text-sm font-medium text-primary hover:text-white transition-colors px-3 py-1 rounded-lg hover:bg-primary/10">
                                        Run <Play className="w-4 h-4" />
                                    </button>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                )}
            </div>

            {/* Create/Edit Template Modal */}
            {isModalOpen && createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                        className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-2xl shadow-2xl max-h-[90vh] flex flex-col">
                        <div className="flex items-center justify-between p-6 border-b border-white/10">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-primary/10 rounded-lg"><Settings2 className="w-5 h-5 text-primary" /></div>
                                <h3 className="text-xl font-bold text-white">{editingTemplate ? "Edit Template" : "Create New Template"}</h3>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="p-1.5 text-neutral-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"><X className="w-5 h-5" /></button>
                        </div>

                        <form onSubmit={handleSaveTemplate} className="flex-1 overflow-y-auto p-6 space-y-5">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-neutral-300 mb-1.5">Name</label>
                                    <input type="text" required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-2 text-white placeholder:text-neutral-500 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50"
                                        placeholder="e.g. News Article Scraper" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-neutral-300 mb-1.5">Type</label>
                                    <div className="flex rounded-lg overflow-hidden border border-white/10">
                                        {(["scrape", "crawl"] as const).map(t => (
                                            <button key={t} type="button" onClick={() => {
                                                const newConfig = t === "crawl" ? { limit: 100, scrapeOptions: { formats: ["markdown"], onlyMainContent: true } } : { formats: ["markdown"], onlyMainContent: true };
                                                setFormData({ ...formData, type: t, config: newConfig });
                                            }} className={cn("flex-1 px-4 py-2 text-sm font-medium transition-colors capitalize",
                                                formData.type === t ? "bg-primary text-primary-foreground" : "bg-black/30 text-neutral-400 hover:text-white hover:bg-white/5")}>
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-neutral-300 mb-1.5">Description</label>
                                <input type="text" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-2 text-white placeholder:text-neutral-500 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50"
                                    placeholder="What does this template do?" />
                            </div>

                            {/* Visual Config Builder */}
                            <TemplateConfigBuilder type={formData.type} config={formData.config} onChange={c => setFormData({ ...formData, config: c })} />

                            <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm text-neutral-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors">Cancel</button>
                                <button type="submit" disabled={isSubmitting}
                                    className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50">
                                    {isSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                                    {editingTemplate ? "Save Changes" : "Create Template"}
                                </button>
                            </div>
                        </form>
                    </motion.div>
                </div>,
                document.body)}

            {/* Run Template Modal */}
            {runModal.open && runModal.template && createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                        className="bg-neutral-900 border border-white/10 rounded-2xl p-6 w-full max-w-2xl shadow-2xl max-h-[85vh] flex flex-col">
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <h3 className="text-xl font-bold text-white">Run: {runModal.template.name}</h3>
                                <p className="text-sm text-neutral-400 mt-1">Type: {runModal.template.type}</p>
                            </div>
                            <button onClick={() => setRunModal({ open: false, template: null, url: "", running: false, result: null })} className="p-1.5 text-neutral-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"><X className="w-5 h-5" /></button>
                        </div>

                        <div className="space-y-4 flex-1 overflow-y-auto">
                            <div>
                                <label className="block text-sm font-medium text-neutral-300 mb-1.5">Target URL</label>
                                <input type="url" required value={runModal.url} onChange={e => setRunModal(prev => ({ ...prev, url: e.target.value }))}
                                    className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-2 text-white placeholder:text-neutral-500 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50"
                                    placeholder="https://example.com" disabled={runModal.running} />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-neutral-500 mb-1.5">Config Preview</label>
                                <pre className="text-xs text-neutral-400 bg-black/40 rounded-lg p-3 border border-white/5 font-mono overflow-x-auto max-h-24">{JSON.stringify(runModal.template.config, null, 2)}</pre>
                            </div>

                            <button onClick={handleRunTemplate} disabled={runModal.running || !runModal.url}
                                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                                {runModal.running ? (<><RefreshCw className="w-5 h-5 animate-spin" /> Running {runModal.template.type}...</>) : (<><Play className="w-5 h-5" /> Run {runModal.template.type === "scrape" ? "Scrape" : "Crawl"}</>)}
                            </button>

                            {runModal.result && (
                                <div className="mt-4">
                                    <div className="flex items-center justify-between mb-2">
                                        <h4 className="text-sm font-semibold text-white">{runModal.result.success ? "✅ Result" : "❌ Error"}</h4>
                                        {runModal.result.success && (
                                            <button onClick={() => {
                                                const blob = new Blob([JSON.stringify(runModal.result, null, 2)], { type: "application/json" });
                                                const u = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = u; a.download = "firecrawl-result.json"; document.body.appendChild(a); a.click(); document.body.removeChild(a);
                                            }} className="text-xs text-primary hover:text-white transition-colors">Download JSON</button>
                                        )}
                                    </div>
                                    <pre className="text-xs text-neutral-300 bg-black/40 rounded-lg p-4 overflow-x-auto border border-white/5 font-mono max-h-60">{JSON.stringify(runModal.result, null, 2)}</pre>
                                </div>
                            )}
                        </div>
                    </motion.div>
                </div>,
                document.body)}
        </>
    );
}
