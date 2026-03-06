import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sidebar } from "./components/Sidebar";
import { DashboardStats } from "./components/DashboardStats";
import { JobsTable } from "./components/JobsTable";
import { TemplatesView } from "./components/TemplatesView";
import { API_BASE } from "./lib/api";

export type ViewState = "dashboard" | "scrapes" | "crawls" | "templates";

function App() {
  const [currentView, setCurrentView] = useState<ViewState>("dashboard");

  // Force dark mode on mount for the premium dark aesthetic
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <div className="flex h-screen bg-neutral-950 text-neutral-50 overflow-hidden font-sans selection:bg-primary/30">
      {/* Background ambient glow effects */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-primary/10 blur-[120px]" />
        <div className="absolute top-[20%] -right-[10%] w-[40%] h-[40%] rounded-full bg-blue-500/10 blur-[120px]" />
      </div>

      <Sidebar currentView={currentView} onViewChange={setCurrentView} />

      <main className="flex-1 relative z-10 overflow-y-auto p-8 lg:p-12 ml-64">
        <header className="mb-10 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-br from-white to-white/50 bg-clip-text text-transparent">
              {currentView === "dashboard" && "Overview"}
              {currentView === "scrapes" && "Scrape Tasks"}
              {currentView === "crawls" && "Crawl Tasks"}
            </h1>
            <p className="text-neutral-400 mt-1">
              {currentView === "dashboard" && "Monitor your data ingestion pipeline."}
              {currentView === "scrapes" && "Manage single-page extraction jobs."}
              {currentView === "crawls" && "Track recursive spider jobs."}
              {currentView === "templates" && "Reusable extraction and crawling rules."}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={async () => {
                try {
                  const res = await fetch(`${API_BASE}/v1/jobs/history?limit=1000`);
                  const data = await res.json();
                  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `firecrawl-export-${new Date().toISOString().split("T")[0]}.json`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                } catch (err) {
                  console.error("Export failed:", err);
                }
              }}
              className="px-4 py-2 bg-white/5 hover:bg-white/10 text-sm font-medium rounded-lg transition-colors border border-white/10 shadow-sm glass"
            >
              Export All Data
            </button>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-orange-400 flex items-center justify-center text-primary-foreground font-bold shadow-lg shadow-primary/20">
              U
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentView}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-8"
          >
            {currentView === "dashboard" && (
              <>
                <DashboardStats />
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mt-8">
                  <div className="glass rounded-xl p-6 border border-white/[0.05] shadow-xl shadow-black/20">
                    <h3 className="text-lg font-semibold mb-4">Recent Scrapes</h3>
                    <JobsTable type="scrape" limit={5} />
                  </div>
                  <div className="glass rounded-xl p-6 border border-white/[0.05] shadow-xl shadow-black/20">
                    <h3 className="text-lg font-semibold mb-4">Recent Crawls</h3>
                    <JobsTable type="crawl" limit={5} />
                  </div>
                </div>
              </>
            )}

            {currentView === "scrapes" && (
              <div className="glass rounded-xl p-6 border border-white/[0.05] shadow-xl shadow-black/20 min-h-[600px]">
                <JobsTable type="scrape" expanded />
              </div>
            )}

            {currentView === "crawls" && (
              <div className="glass rounded-xl p-6 border border-white/[0.05] shadow-xl shadow-black/20 min-h-[600px]">
                <JobsTable type="crawl" expanded />
              </div>
            )}

            {currentView === "templates" && (
              <TemplatesView />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

export default App;
