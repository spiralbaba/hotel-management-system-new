
const express = require("express");
const router = express.Router();

const pool = require("../config/db");
const verifyToken = require("../middleware/authMiddleware");

// All driver routes require authentication.
router.use(verifyToken);

// Admin-only authorization.
function adminOnly(req, res, next) {
    if (req.user.role !== "ADMIN") {
        return res.status(403).json({
            message: "Access denied. Admin only."
        });
    }

    next();
}

// Common input validation.
function validateDriver(data) {
    const { name, age, gender, company, brand, location } = data;

    if (
        typeof name !== "string" || !name.trim() || name.trim().length > 100 ||
        !Number.isInteger(Number(age)) || Number(age) < 18 || Number(age) > 100 ||
        typeof gender !== "string" || !gender.trim() || gender.trim().length > 20 ||
        typeof company !== "string" || !company.trim() || company.trim().length > 100 ||
        typeof brand !== "string" || !brand.trim() || brand.trim().length > 100
    ) {
        return false;
    }

    if (
        location !== undefined &&
        location !== null &&
        (typeof location !== "string" || location.length > 150)
    ) {
        return false;
    }

    return true;
}

// GET all drivers.
// Admin can see all drivers; Staff can see active drivers only.
router.get("/", async (req, res) => {
    try {
        let sql = `
            SELECT id, name, age, gender, company, brand,
                   availability, location, active
            FROM drivers
        `;

        if (req.user.role !== "ADMIN") {
            sql += " WHERE active = 1";
        }

        sql += " ORDER BY id DESC";

        const [drivers] = await pool.query(sql);

        res.status(200).json(drivers);
    } catch (error) {
        console.error("Get drivers error:", error);
        res.status(500).json({ message: "Failed to fetch drivers." });
    }
});

// GET a single driver by ID.
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({ message: "Invalid driver ID." });
        }

        let sql = `
            SELECT id, name, age, gender, company, brand,
                   availability, location, active
            FROM drivers
            WHERE id = ?
        `;

        const params = [id];

        if (req.user.role !== "ADMIN") {
            sql += " AND active = 1";
        }

        const [rows] = await pool.query(sql, params);

        if (rows.length === 0) {
            return res.status(404).json({ message: "Driver not found." });
        }

        res.status(200).json(rows[0]);
    } catch (error) {
        console.error("Get driver error:", error);
        res.status(500).json({ message: "Failed to fetch driver." });
    }
});

// ADD a new driver (Admin only).
router.post("/", adminOnly, async (req, res) => {
    try {
        const { name, age, gender, company, brand, location } = req.body;

        if (!validateDriver(req.body)) {
            return res.status(400).json({
                message: "Invalid driver details. Check all required fields."
            });
        }

        const [result] = await pool.query(
            `INSERT INTO drivers
             (name, age, gender, company, brand, availability, location, active)
             VALUES (?, ?, ?, ?, ?, 'AVAILABLE', ?, 1)`,
            [
                name.trim(),
                Number(age),
                gender.trim(),
                company.trim(),
                brand.trim(),
                location?.trim() || null
            ]
        );

        res.status(201).json({
            message: "Driver added successfully.",
            driverId: result.insertId
        });
    } catch (error) {
        console.error("Add driver error:", error);
        res.status(500).json({ message: "Failed to add driver." });
    }
});

// UPDATE driver details (Admin only).
// Availability and active status are handled by separate endpoints.
router.put("/:id", adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const { name, age, gender, company, brand, location } = req.body;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({ message: "Invalid driver ID." });
        }

        if (!validateDriver(req.body)) {
            return res.status(400).json({
                message: "Invalid driver details. Check all required fields."
            });
        }

        const [existing] = await pool.query(
            "SELECT id FROM drivers WHERE id = ?",
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({ message: "Driver not found." });
        }

        const [result] = await pool.query(
            `UPDATE drivers
             SET name = ?, age = ?, gender = ?, company = ?,
                 brand = ?, location = ?
             WHERE id = ?`,
            [
                name.trim(),
                Number(age),
                gender.trim(),
                company.trim(),
                brand.trim(),
                location?.trim() || null,
                id
            ]
        );

        res.status(200).json({ message: "Driver updated successfully." });
    } catch (error) {
        console.error("Update driver error:", error);
        res.status(500).json({ message: "Failed to update driver." });
    }
});

// ACTIVATE / DEACTIVATE driver (Admin only).
router.patch("/:id/status", adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const { active } = req.body;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({ message: "Invalid driver ID." });
        }

        if (typeof active !== "boolean") {
            return res.status(400).json({
                message: "active must be true or false."
            });
        }

        const [rows] = await pool.query(
            "SELECT id FROM drivers WHERE id = ?",
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: "Driver not found." });
        }

        if (!active) {
            const [activeJourneys] = await pool.query(
                `SELECT id
                FROM pickups
                WHERE driver_id = ?
                AND status IN ('ASSIGNED', 'IN_PROGRESS')
                LIMIT 1`,
                [id]
            );

            if (activeJourneys.length > 0) {
                return res.status(409).json({
                    message: "A driver with an active journey cannot be deactivated."
                });
            }
        }

        await pool.query(
            "UPDATE drivers SET active = ? WHERE id = ?",
            [active ? 1 : 0, id]
        );

        res.status(200).json({
            message: active
                ? "Driver activated successfully."
                : "Driver deactivated successfully."
        });
    } catch (error) {
        console.error("Driver status error:", error);
        res.status(500).json({ message: "Failed to update driver status." });
    }
});

// Availability is managed automatically by Pickup / Drop services.
router.patch("/:id/availability", (req, res) => {
    return res.status(403).json({
        message: "Driver availability is managed automatically through Pickup / Drop services."
    });
});

// DELETE driver (Admin only).
router.delete("/:id", adminOnly, async (req, res) => {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({ message: "Invalid driver ID." });
        }

        const [rows] = await pool.query(
            "SELECT availability FROM drivers WHERE id = ?",
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: "Driver not found." });
        }

        if (rows[0].availability === "BUSY") {
            return res.status(409).json({
                message: "A busy driver cannot be deleted."
            });
        }

        await pool.query("DELETE FROM drivers WHERE id = ?", [id]);

        res.status(200).json({ message: "Driver deleted successfully." });
    } catch (error) {
        console.error("Delete driver error:", error);
        res.status(500).json({ message: "Failed to delete driver." });
    }
});

module.exports = router;
