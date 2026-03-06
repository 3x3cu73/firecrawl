import { Response } from "express";
import { RequestWithAuth } from "./types";
import { nuqPool, NuQ } from "../../services/worker/nuq";
import { v7 as uuidv7 } from "uuid";
import { logger } from "../../lib/logger";

export async function jobsRetryController(
    req: RequestWithAuth,
    res: Response,
) {
    try {
        const jobId = (req.params as any).jobId;
        const teamId = req.auth.team_id;
        // In self-hosted bypass mode, team_id is the literal string "bypass" which is not a valid UUID.
        // Skip the owner_id filter in that case.
        const isBypass = teamId === "bypass" || teamId?.startsWith("bypass_");

        // 1. Lookup the failed job
        const jobRes = isBypass
            ? await nuqPool.query(`SELECT * FROM nuq.queue_scrape WHERE id = $1;`, [jobId])
            : await nuqPool.query(`SELECT * FROM nuq.queue_scrape WHERE id = $1 AND owner_id = $2;`, [jobId, teamId]);

        if (jobRes.rows.length === 0) {
            return res.status(404).json({ success: false, error: "Job not found" });
        }

        const job = jobRes.rows[0];

        // 2. Verify it is part of a crawl
        if (!job.group_id) {
            return res.status(400).json({ success: false, error: "Only scrape jobs that are part of a crawl group can be retried this way" });
        }

        if (job.status !== "failed" && job.status !== "completed") {
            return res.status(400).json({ success: false, error: "Can only retry failed or completed jobs" });
        }

        // 3. Delete the old failed job record
        await nuqPool.query(`DELETE FROM nuq.queue_scrape WHERE id = $1;`, [jobId]);

        // 4. Re-enqueue with original settings + same group_id (so it counts in the crawl)
        const queue = new NuQ("nuq.queue_scrape", {});
        const originalData = job.data;
        const newJobId = uuidv7();
        const ownerIdForInsert = isBypass ? job.owner_id : teamId;

        await queue.addJob(newJobId, originalData, {
            priority: job.priority || 10,
            groupId: job.group_id,
            ownerId: ownerIdForInsert
        });

        return res.status(200).json({ success: true, id: newJobId, message: "Job successfully retried" });

    } catch (err: any) {
        logger.error("Failed to retry job", { error: err.message });
        return res.status(500).json({ success: false, error: "Failed to retry job" });
    }
}
