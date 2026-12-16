
const express = require("express");
const pool = require("../config/db");
const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken);

// ADMIN ONLY
router.use((req, res, next) => {

    if (req.user.role !== "ADMIN") {
        return res.status(403).json({
            message: "Access denied. Admin only."
        });
    }

    next();
});

function validId(id) {
    return /^\d+$/.test(String(id)) && Number(id) > 0;
}

function validateDepartment(data) {

    return (
        typeof data.name === "string" &&
        data.name.trim().length > 0 &&
        data.name.trim().length <= 100 &&
        data.budget !== undefined &&
        data.budget !== null &&
        Number.isFinite(Number(data.budget)) &&
        Number(data.budget) >= 0 &&
        Number(data.budget) <= 9999999999.99
    );
}

// ========================================
// GET ALL DEPARTMENTS
// ========================================

router.get("/", async (req, res) => {

    try {

        const [departments] = await pool.query(
            `SELECT id, name, budget
             FROM departments
             ORDER BY name`
        );

        res.json(departments);

    } catch (error) {

        console.error("Fetch departments error:", error);

        res.status(500).json({
            message: "Failed to fetch departments."
        });
    }
});

// ========================================
// GET DEPARTMENT BY ID
// ========================================

router.get("/:id", async (req, res) => {

    const id = req.params.id;

    if (!validId(id)) {
        return res.status(400).json({
            message: "Invalid department ID."
        });
    }

    try {

        const [departments] = await pool.query(
            "SELECT id, name, budget FROM departments WHERE id = ?",
            [id]
        );

        if (departments.length === 0) {
            return res.status(404).json({
                message: "Department not found."
            });
        }

        res.json(departments[0]);

    } catch (error) {

        console.error("Fetch department error:", error);

        res.status(500).json({
            message: "Failed to fetch department."
        });
    }
});

// ========================================
// ADD DEPARTMENT
// ========================================

router.post("/", async (req, res) => {

    const { name, budget } = req.body;

    if (!validateDepartment(req.body)) {
        return res.status(400).json({
            message: "Please provide a valid department name and budget."
        });
    }

    try {

        const [result] = await pool.query(
            `INSERT INTO departments (name, budget)
             VALUES (?, ?)`,
            [
                name.trim(),
                Number(budget)
            ]
        );

        res.status(201).json({
            message: "Department added successfully.",
            departmentId: result.insertId
        });

    } catch (error) {

        console.error("Add department error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Department name already exists."
            });
        }

        res.status(500).json({
            message: "Failed to add department."
        });
    }
});

// ========================================
// UPDATE DEPARTMENT
// ========================================

router.put("/:id", async (req, res) => {

    const id = req.params.id;

    const { name, budget } = req.body;

    if (!validId(id)) {
        return res.status(400).json({
            message: "Invalid department ID."
        });
    }

    if (!validateDepartment(req.body)) {
        return res.status(400).json({
            message: "Please provide a valid department name and budget."
        });
    }

    try {

        const [existing] = await pool.query(
            "SELECT id FROM departments WHERE id = ?",
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                message: "Department not found."
            });
        }

        await pool.query(
            `UPDATE departments
             SET name = ?, budget = ?
             WHERE id = ?`,
            [
                name.trim(),
                Number(budget),
                id
            ]
        );

        res.json({
            message: "Department updated successfully."
        });

    } catch (error) {

        console.error("Update department error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Another department already uses this name."
            });
        }

        res.status(500).json({
            message: "Failed to update department."
        });
    }
});

// ========================================
// DELETE DEPARTMENT
// ========================================

router.delete("/:id", async (req, res) => {

    const id = req.params.id;

    if (!validId(id)) {
        return res.status(400).json({
            message: "Invalid department ID."
        });
    }

    try {

        const [existing] = await pool.query(
            "SELECT id FROM departments WHERE id = ?",
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                message: "Department not found."
            });
        }

        await pool.query(
            "DELETE FROM departments WHERE id = ?",
            [id]
        );

        res.json({
            message: "Department deleted successfully."
        });

    } catch (error) {

        console.error("Delete department error:", error);

        if (
            error.code === "ER_ROW_IS_REFERENCED_2" ||
            error.code === "ER_ROW_IS_REFERENCED"
        ) {
            return res.status(409).json({
                message: "This department is being used elsewhere and cannot be deleted."
            });
        }

        res.status(500).json({
            message: "Failed to delete department."
        });
    }
});

module.exports = router;
