import { Response } from "express";
import { RequestWithAuth } from "./types";
import { v7 as uuidv7 } from "uuid";
import { logger } from "../../lib/logger";
import { nuqPool } from "../../services/worker/nuq";
import {
    getCrawl,
    saveCrawl,
    markCrawlActive,
    crawlToCrawler,
} from "../../lib/crawl-redis";
import { _addScrapeJobToBullMQ } from "../../services/queue-jobs";
import { crawlGroup } from "../../services/worker/nuq";

export async function jobsRecrawlController(
    req: RequestWithAuth,
    res: Response,
) {
    try {
        const jobId = (req.params as any).jobId;
        const teamId = req.auth.team_id;
        const isBypass = teamId === "bypass" || teamId?.startsWith("bypass_");

        // 1. Look up the original crawl group
        const crawlRes = await nuqPool.query(
            `SELECT * FROM nuq.group_crawl WHERE id = $1;`,
            [jobId]
        );

        if (crawlRes.rows.length === 0) {
            return res.status(404).json({ success: false, error: "Crawl not found" });
        }

        // 2. Get the stored crawl config from Redis (has originUrl, crawlerOptions, scrapeOptions)
        const storedCrawl = await getCrawl(jobId);

        if (!storedCrawl) {
            // Fallback: try to get the origin URL from child scrapes
            const urlRes = await nuqPool.query(
                `SELECT data->>'url' as url, data as data FROM nuq.queue_scrape
                 WHERE group_id = $1 AND data->>'url' IS NOT NULL
                 LIMIT 1;`,
                [jobId]
            );

            if (urlRes.rows.length === 0) {
                return res.status(404).json({ success: false, error: "Could not recover original crawl configuration. The crawl may have expired from cache (older than 24h)." });
            }

            // Minimal recrawl with just the URL
            const originUrl = urlRes.rows[0].url;
            const newId = uuidv7();
            const minimalSc = {
                originUrl,
                crawlerOptions: { limit: 10000 },
                scrapeOptions: { formats: ["markdown"] } as any,
                internalOptions: { teamId: isBypass ? "bypass" : teamId } as any,
                team_id: isBypass ? "bypass" : teamId,
                createdAt: Date.now(),
            };

            await crawlGroup.addGroup(newId, minimalSc.team_id, 24 * 60 * 60 * 1000, `Recrawl of ${originUrl}`);
            await saveCrawl(newId, minimalSc);
            await markCrawlActive(newId);
            await _addScrapeJobToBullMQ(
                {
                    mode: "kickoff" as const,
                    url: originUrl,
                    team_id: minimalSc.team_id,
                    crawlerOptions: minimalSc.crawlerOptions,
                    scrapeOptions: minimalSc.scrapeOptions,
                    internalOptions: minimalSc.internalOptions,
                    crawl_id: newId,
                    origin: "api",
                    v1: true,
                    zeroDataRetention: false,
                    apiKeyId: null,
                },
                uuidv7(),
            );

            return res.status(200).json({ success: true, id: newId, message: "Recrawl started (minimal config — original config expired from cache)" });
        }

        // 3. Create a fresh crawl with the same config
        const newId = uuidv7();
        const newSc: any = {
            ...storedCrawl,
            // Reset state for fresh crawl
            cancelled: undefined,
            robots: undefined,
            createdAt: Date.now(),
            // Keep same team_id
            team_id: isBypass ? storedCrawl.team_id : teamId,
        };

        logger.info("Recrawling", { originalCrawlId: jobId, newCrawlId: newId, originUrl: newSc.originUrl });

        // Get robots.txt again
        try {
            const crawler = crawlToCrawler(newId, newSc, null as any);
            newSc.robots = await crawler.getRobotsTxt(newSc.scrapeOptions?.skipTlsVerification as any);
        } catch (_) { /* robots.txt failure is non-fatal */ }

        await crawlGroup.addGroup(newId, newSc.team_id, 24 * 60 * 60 * 1000, `Recrawl of ${newSc.originUrl}`);
        await saveCrawl(newId, newSc);
        await markCrawlActive(newId);

        await _addScrapeJobToBullMQ(
            {
                mode: "kickoff" as const,
                url: newSc.originUrl!,
                team_id: newSc.team_id,
                crawlerOptions: newSc.crawlerOptions,
                scrapeOptions: newSc.scrapeOptions,
                internalOptions: newSc.internalOptions,
                crawl_id: newId,
                origin: "api",
                v1: true,
                zeroDataRetention: newSc.zeroDataRetention || false,
                apiKeyId: null,
            },
            uuidv7(),
        );

        return res.status(200).json({
            success: true,
            id: newId,
            message: `Recrawl started for ${newSc.originUrl}`,
        });

    } catch (err: any) {
        logger.error("Failed to recrawl", { error: err.message });
        return res.status(500).json({ success: false, error: "Failed to start recrawl" });
    }
}
