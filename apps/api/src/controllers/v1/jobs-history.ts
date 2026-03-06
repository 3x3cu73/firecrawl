import { Response, Request } from "express";
import { nuqPool } from "../../services/worker/nuq";

export async function getJobsHistoryController(req: Request, res: Response) {
    try {
        const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;

        // Fetch scrapes (exclude crawl child scrapes - those with group_id)
        const scrapesRes = await nuqPool.query(`
      SELECT id, status, created_at, finished_at, data, failedreason as error, returnvalue,
             group_id
      FROM nuq.queue_scrape
      ORDER BY created_at DESC
      LIMIT $1;
    `, [limit]);

        // Fetch crawl groups from group_crawl table (the real parent crawl jobs)
        const crawlsRes = await nuqPool.query(`
      SELECT gc.id, gc.status, gc.created_at, gc.name
      FROM nuq.group_crawl gc
      ORDER BY gc.created_at DESC
      LIMIT $1;
    `, [limit]);

        const scrapeDocs = scrapesRes.rows || [];
        const crawlDocs = crawlsRes.rows || [];

        // For each crawl, get page counts and origin URL
        const crawlJobs: any[] = [];
        for (const crawl of crawlDocs) {
            const countRes = await nuqPool.query(`
                SELECT 
                    COUNT(*) FILTER (WHERE status = 'completed') as completed,
                    COUNT(*) FILTER (WHERE status = 'failed') as failed,
                    COUNT(*) as total,
                    MIN(created_at) as first_created,
                    MAX(finished_at) as last_finished
                FROM nuq.queue_scrape
                WHERE group_id = $1;
            `, [crawl.id]);

            const urlRes = await nuqPool.query(`
                SELECT data->>'url' as url FROM nuq.queue_scrape 
                WHERE group_id = $1 AND data->>'url' IS NOT NULL AND data->>'url' != ''
                LIMIT 1;
            `, [crawl.id]);

            const stats = countRes.rows[0] || {};
            const originUrl = urlRes.rows[0]?.url || "N/A";
            const totalPages = parseInt(stats.total || "0", 10);
            const completedPages = parseInt(stats.completed || "0", 10);
            const failedPages = parseInt(stats.failed || "0", 10);

            crawlJobs.push({
                id: crawl.id,
                name: crawl.name,
                url: originUrl,
                type: "crawl" as const,
                status: crawl.status.toLowerCase(),
                timestamp: stats.first_created || crawl.created_at,
                duration: stats.last_finished && stats.first_created
                    ? `${Math.round((new Date(stats.last_finished).getTime() - new Date(stats.first_created).getTime()) / 1000)}s`
                    : crawl.status === "active" ? "In progress" : "Pending",
                pagesExtracted: completedPages,
                totalPages,
                failedPages,
                error: null,
                hasData: completedPages > 0,
            });
        }

        // Map standalone scrape jobs (filter out child scrapes for the history view)
        const standaloneFilter = (doc: any) => !doc.group_id;
        const mapScrapeJob = (doc: any) => ({
            id: doc.id,
            url: doc.data?.url || doc.data?.scrapeOptions?.url || "N/A",
            type: "scrape" as const,
            status: doc.status.toLowerCase(),
            timestamp: doc.created_at,
            duration: doc.finished_at
                ? `${Math.round((new Date(doc.finished_at).getTime() - new Date(doc.created_at).getTime()) / 1000)}s`
                : doc.status === "active" ? "In progress" : "Pending",
            pagesExtracted: doc.status === "completed" ? 1 : 0,
            error: doc.error,
            hasData: doc.returnvalue != null,
        });

        const combined = [
            ...scrapeDocs.filter(standaloneFilter).map(mapScrapeJob),
            ...crawlJobs,
        ];

        // Sort combined by timestamp descending
        combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

        return res.status(200).json({ success: true, data: combined.slice(0, limit) });
    } catch (err: any) {
        return res.status(500).json({ success: false, error: err.message });
    }
}

// Get detailed job data (returnvalue) for download
export async function getJobDataController(req: Request, res: Response) {
    try {
        const { id } = req.params;
        const { type } = req.query;

        // For crawl jobs, fetch from group_crawl + all child scrapes
        if (type === "crawl") {
            const crawlRes = await nuqPool.query(
                `SELECT id, status, created_at FROM nuq.group_crawl WHERE id = $1;`,
                [id]
            );

            if (crawlRes.rows.length === 0) {
                return res.status(404).json({ success: false, error: "Crawl job not found" });
            }

            const crawl = crawlRes.rows[0];

            // Fetch ALL child scrapes for this crawl
            const pagesRes = await nuqPool.query(`
                SELECT id, data->>'url' as url, returnvalue, status, finished_at, created_at, failedreason as error
                FROM nuq.queue_scrape
                WHERE group_id = $1
                ORDER BY created_at ASC;
            `, [id]);

            return res.status(200).json({
                success: true,
                data: {
                    id: crawl.id,
                    type: "crawl",
                    status: crawl.status,
                    startedAt: crawl.created_at,
                    totalPages: pagesRes.rows.length,
                    completedPages: pagesRes.rows.filter((p: any) => p.status === "completed").length,
                    failedPages: pagesRes.rows.filter((p: any) => p.status === "failed").length,
                    pages: pagesRes.rows.map((p: any) => ({
                        id: p.id,
                        url: p.url,
                        status: p.status,
                        startedAt: p.created_at,
                        completedAt: p.finished_at,
                        error: p.error,
                        data: p.returnvalue,
                    })),
                },
            });
        }

        // For scrape jobs
        const { rows } = await nuqPool.query(
            `SELECT id, status, data, returnvalue, finished_at, created_at FROM nuq.queue_scrape WHERE id = $1;`,
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ success: false, error: "Job not found" });
        }

        const job = rows[0];
        return res.status(200).json({
            success: true,
            data: {
                id: job.id,
                type: "scrape",
                status: job.status,
                url: job.data?.url || job.data?.scrapeOptions?.url || "N/A",
                config: job.data,
                result: job.returnvalue,
                completedAt: job.finished_at,
                startedAt: job.created_at,
            },
        });
    } catch (err: any) {
        return res.status(500).json({ success: false, error: err.message });
    }
}

// Get aggregate stats for the dashboard
export async function getDashboardStatsController(req: Request, res: Response) {
    try {
        // Total scrapes (standalone only)
        const scrapeCountRes = await nuqPool.query(`SELECT COUNT(*) as count FROM nuq.queue_scrape WHERE group_id IS NULL;`);
        const totalScrapes = parseInt(scrapeCountRes.rows[0]?.count || "0", 10);

        // Total crawls
        const crawlCountRes = await nuqPool.query(`SELECT COUNT(*) as count FROM nuq.group_crawl;`);
        const totalCrawls = parseInt(crawlCountRes.rows[0]?.count || "0", 10);

        // Active crawls
        const activeCrawlRes = await nuqPool.query(`SELECT COUNT(*) as count FROM nuq.group_crawl WHERE status = 'active';`);
        const activeCrawls = parseInt(activeCrawlRes.rows[0]?.count || "0", 10);

        // Active scrapes
        const activeScrapeRes = await nuqPool.query(`SELECT COUNT(*) as count FROM nuq.queue_scrape WHERE status = 'active';`);
        const activeScrapes = parseInt(activeScrapeRes.rows[0]?.count || "0", 10);

        // Completed scrapes
        const completedRes = await nuqPool.query(`SELECT COUNT(*) as count FROM nuq.queue_scrape WHERE status = 'completed';`);
        const completedScrapes = parseInt(completedRes.rows[0]?.count || "0", 10);

        // Failed scrapes
        const failedRes = await nuqPool.query(`SELECT COUNT(*) as count FROM nuq.queue_scrape WHERE status = 'failed';`);
        const failedScrapes = parseInt(failedRes.rows[0]?.count || "0", 10);

        // Total pages scraped (all scrapes including crawl children)
        const totalPagesRes = await nuqPool.query(`SELECT COUNT(*) as count FROM nuq.queue_scrape WHERE status = 'completed';`);
        const totalPages = parseInt(totalPagesRes.rows[0]?.count || "0", 10);

        // Avg duration (completed scrapes)
        const avgDurationRes = await nuqPool.query(`
            SELECT AVG(EXTRACT(EPOCH FROM (finished_at - created_at))) as avg_seconds
            FROM nuq.queue_scrape
            WHERE status = 'completed' AND finished_at IS NOT NULL;
        `);
        const avgDuration = parseFloat(avgDurationRes.rows[0]?.avg_seconds || "0");

        const successRate = (completedScrapes + failedScrapes) > 0
            ? ((completedScrapes / (completedScrapes + failedScrapes)) * 100).toFixed(1)
            : "100.0";

        return res.status(200).json({
            success: true,
            data: {
                totalPages,
                activeCrawlers: activeScrapes + activeCrawls,
                successRate: `${successRate}%`,
                avgDuration: avgDuration > 0 ? `${avgDuration.toFixed(1)}s` : "N/A",
                totalScrapes,
                totalCrawls,
                completedScrapes,
                failedScrapes,
            },
        });
    } catch (err: any) {
        return res.status(500).json({ success: false, error: err.message });
    }
}
