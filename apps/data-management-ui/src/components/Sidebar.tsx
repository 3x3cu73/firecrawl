import { motion } from "framer-motion";
import { cn } from "../lib/utils";
import type { ViewState } from "../App";
import { LayoutDashboard, Globe, Rows3, Settings, LibrarySquare } from "lucide-react";

interface SidebarProps {
    currentView: ViewState;
    onViewChange: (view: ViewState) => void;
}

export function Sidebar({ currentView, onViewChange }: SidebarProps) {
    const links = [
        { id: "dashboard", label: "Overview", icon: LayoutDashboard },
        { id: "scrapes", label: "Scrape Jobs", icon: Rows3 },
        { id: "crawls", label: "Crawl Jobs", icon: Globe },
        { id: "templates", label: "Templates", icon: LibrarySquare },
    ] as const;

    return (
        <aside className="w-64 border-r border-white/10 glass flex flex-col fixed h-full z-20 top-0 left-0 bg-neutral-950/50 backdrop-blur-xl">
            <div className="p-6">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary shadow-lg shadow-primary/30 flex items-center justify-center">
                        <svg
                            className="w-5 h-5 text-white"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            xmlns="http://www.w3.org/2000/svg"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                    </div>
                    <span className="font-bold text-xl tracking-tight text-white">Firecrawl</span>
                </div>
            </div>

            <nav className="flex-1 px-4 py-4 space-y-2">
                {links.map((link) => {
                    const isActive = currentView === link.id;
                    const Icon = link.icon;

                    return (
                        <button
                            key={link.id}
                            onClick={() => onViewChange(link.id as ViewState)}
                            className={cn(
                                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all relative overflow-hidden group",
                                isActive
                                    ? "text-white"
                                    : "text-neutral-400 hover:text-white hover:bg-white/5"
                            )}
                        >
                            {isActive && (
                                <motion.div
                                    layoutId="active-indicator"
                                    className="absolute inset-0 bg-primary/20 bg-gradient-to-r from-primary/30 to-transparent border-l-2 border-primary z-0"
                                    initial={false}
                                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                                />
                            )}
                            <Icon className={cn("w-5 h-5 z-10 transition-transform group-hover:scale-110", isActive && "text-primary")} />
                            <span className="z-10">{link.label}</span>
                        </button>
                    );
                })}
            </nav>

            <div className="p-4 border-t border-white/10">
                <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-neutral-400 hover:text-white hover:bg-white/5 transition-all">
                    <Settings className="w-5 h-5" />
                    Settings
                </button>
            </div>
        </aside>
    );
}
