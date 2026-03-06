import { Response, Request } from "express";
import { nuqPool } from "../../services/worker/nuq";
import { config } from "../../config";

export async function getTemplatesController(req: Request, res: Response) {
    try {
        const { rows } = await nuqPool.query(
            `SELECT * FROM nuq.templates ORDER BY created_at DESC;`
        );
        return res.status(200).json({ success: true, data: rows });
    } catch (err: any) {
        return res.status(500).json({ success: false, error: err.message });
    }
}

export async function createTemplateController(req: Request, res: Response) {
    try {
        const { name, type, description, config: templateConfig } = req.body;

        if (!name || !type) {
            return res.status(400).json({ success: false, error: "Missing required fields" });
        }

        const { rows } = await nuqPool.query(
            `INSERT INTO nuq.templates (name, type, description, config) VALUES ($1, $2, $3, $4) RETURNING *;`,
            [name, type, description, templateConfig || {}]
        );

        return res.status(201).json({ success: true, data: rows[0] });
    } catch (err: any) {
        return res.status(500).json({ success: false, error: err.message });
    }
}

export async function updateTemplateController(req: Request, res: Response) {
    try {
        const { id } = req.params;
        const body = req.body;

        const sets: string[] = [];
        const values: any[] = [];
        let idx = 1;
        for (const [key, val] of Object.entries(body)) {
            if (['name', 'type', 'description', 'config'].includes(key)) {
                sets.push(`${key} = $${idx}`);
                values.push(val);
                idx++;
            }
        }

        if (sets.length === 0) {
            return res.status(200).json({ success: true, data: {} });
        }

        values.push(new Date());
        sets.push(`updated_at = $${idx}`);
        idx++;

        values.push(id);
        const { rows } = await nuqPool.query(
            `UPDATE nuq.templates SET ${sets.join(", ")} WHERE id = $${idx} RETURNING *;`,
            values
        );

        if (rows.length === 0) return res.status(404).json({ success: false, error: "Not found" });

        return res.status(200).json({ success: true, data: rows[0] });
    } catch (err: any) {
        return res.status(500).json({ success: false, error: err.message });
    }
}

export async function deleteTemplateController(req: Request, res: Response) {
    try {
        const { id } = req.params;

        await nuqPool.query(`DELETE FROM nuq.templates WHERE id = $1;`, [id]);

        return res.status(200).json({ success: true });
    } catch (err: any) {
        return res.status(500).json({ success: false, error: err.message });
    }
}
