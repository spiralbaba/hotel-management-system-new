
const express = require("express");
const router = express.Router();

const pool = require("../config/db");
const verifyToken = require("../middleware/authMiddleware");

router.use(verifyToken);

// GET ALL PICKUP / DROP RECORDS
router.get("/", async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT
                p.id,
                p.customer_id,
                p.customer_name,
                p.guest_phone,
                p.driver_id,
                d.name AS driver_name,
                p.service_type,
                p.location,
                p.destination,
                p.service_time,
                p.status
            FROM pickups p
            INNER JOIN drivers d ON p.driver_id = d.id
            ORDER BY p.id DESC
        `);

        res.json(rows);
    } catch (error) {
        console.error("Fetch pickups error:", error);
        res.status(500).json({ message: "Failed to fetch journeys." });
    }
});

// GET ONE PICKUP / DROP RECORD
router.get("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ message: "Invalid journey ID." });
        }

        const [rows] = await pool.query(`
            SELECT
                p.*,
                d.name AS driver_name
            FROM pickups p
            INNER JOIN drivers d ON p.driver_id = d.id
            WHERE p.id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({ message: "Journey not found." });
        }

        res.json(rows[0]);
    } catch (error) {
        console.error("Fetch journey error:", error);
        res.status(500).json({ message: "Failed to fetch journey." });
    }
});

// CREATE AND ASSIGN A JOURNEY
router.post("/", async (req, res) => {
    let connection;

    try {
        const {
            customer_id,
            customer_name,
            guest_phone,
            driver_id,
            service_type,
            location,
            destination,
            service_time
        } = req.body;

        const driverId = Number(driver_id);
        const customerId = customer_id ? Number(customer_id) : null;

        if (
            !Number.isInteger(driverId) || driverId <= 0 ||
            !["PICKUP", "DROP"].includes(service_type) ||
            typeof location !== "string" || !location.trim() ||
            typeof destination !== "string" || !destination.trim() ||
            !service_time || Number.isNaN(new Date(service_time).getTime())
        ) {
            return res.status(400).json({
                message: "Please provide valid journey details."
            });
        }

        // Either select an existing hotel customer OR enter a standalone guest.
        if (customerId !== null) {
            if (!Number.isInteger(customerId) || customerId <= 0) {
                return res.status(400).json({ message: "Invalid customer ID." });
            }
        } else if (
            typeof customer_name !== "string" || !customer_name.trim() ||
            typeof guest_phone !== "string" || !guest_phone.trim()
        ) {
            return res.status(400).json({
                message: "For a guest journey, customer name and phone are required."
            });
        }

        if (
            location.trim().length > 200 ||
            destination.trim().length > 200 ||
            (customer_name && customer_name.trim().length > 100) ||
            (guest_phone && guest_phone.trim().length > 20)
        ) {
            return res.status(400).json({ message: "One or more fields are too long." });
        }

        connection = await pool.getConnection();
        await connection.beginTransaction();

        let savedCustomerName = customer_name?.trim() || null;

        // Lock and validate the selected hotel customer.
        if (customerId !== null) {
            const [customers] = await connection.query(
                `SELECT id, name FROM customers WHERE id = ? FOR UPDATE`,
                [customerId]
            );

            if (customers.length === 0) {
                await connection.rollback();
                return res.status(404).json({ message: "Active customer not found." });
            }

            savedCustomerName = customers[0].name;
        }

        // Lock driver to prevent two simultaneous assignments.
        const [drivers] = await connection.query(
            `SELECT id, availability, active
             FROM drivers
             WHERE id = ?
             FOR UPDATE`,
            [driverId]
        );

        if (drivers.length === 0 || !drivers[0].active) {
            await connection.rollback();
            return res.status(404).json({ message: "Active driver not found." });
        }

        if (drivers[0].availability !== "AVAILABLE") {
            await connection.rollback();
            return res.status(409).json({
                message: "This driver is currently busy."
            });
        }

        // Create the assigned journey.
        const [result] = await connection.query(
            `INSERT INTO pickups
            (
                customer_id,
                customer_name,
                guest_phone,
                driver_id,
                service_type,
                location,
                destination,
                service_time,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ASSIGNED')`,
            [
                customerId,
                savedCustomerName,
                customerId === null ? guest_phone.trim() : null,
                driverId,
                service_type,
                location.trim(),
                destination.trim(),
                new Date(service_time)
            ]
        );

        // Mark driver busy in the same transaction.
        await connection.query(
            `UPDATE drivers SET availability = 'BUSY' WHERE id = ?`,
            [driverId]
        );

        await connection.commit();

        res.status(201).json({
            message: "Journey assigned successfully.",
            journeyId: result.insertId
        });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Create journey error:", error);
        res.status(500).json({ message: "Failed to assign journey." });

    } finally {
        if (connection) connection.release();
    }
});

// START A JOURNEY
router.patch("/:id/start", async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ message: "Invalid journey ID." });
        }

        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT status FROM pickups WHERE id = ? FOR UPDATE`,
            [id]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Journey not found." });
        }

        if (rows[0].status !== "ASSIGNED") {
            await connection.rollback();
            return res.status(409).json({
                message: "Only assigned journeys can be started."
            });
        }

        await connection.query(
            `UPDATE pickups SET status = 'IN_PROGRESS' WHERE id = ?`,
            [id]
        );

        await connection.commit();

        res.json({ message: "Journey started successfully." });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Start journey error:", error);
        res.status(500).json({ message: "Failed to start journey." });

    } finally {
        if (connection) connection.release();
    }
});

// COMPLETE A JOURNEY
router.patch("/:id/complete", async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ message: "Invalid journey ID." });
        }

        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT driver_id, status
             FROM pickups
             WHERE id = ?
             FOR UPDATE`,
            [id]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Journey not found." });
        }

        const journey = rows[0];

        if (journey.status !== "IN_PROGRESS") {
            await connection.rollback();
            return res.status(409).json({
                message: "Only in-progress journeys can be completed."
            });
        }

        // Lock the assigned driver.
        await connection.query(
            `SELECT id FROM drivers WHERE id = ? FOR UPDATE`,
            [journey.driver_id]
        );

        await connection.query(
            `UPDATE pickups SET status = 'COMPLETED' WHERE id = ?`,
            [id]
        );

        await connection.query(
            `UPDATE drivers SET availability = 'AVAILABLE' WHERE id = ?`,
            [journey.driver_id]
        );

        await connection.commit();

        res.json({
            message: "Journey completed. Driver is now available."
        });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Complete journey error:", error);
        res.status(500).json({ message: "Failed to complete journey." });

    } finally {
        if (connection) connection.release();
    }
});

// CANCEL AN ASSIGNED JOURNEY
router.patch("/:id/cancel", async (req, res) => {
    let connection;

    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ message: "Invalid journey ID." });
        }

        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT driver_id, status
             FROM pickups
             WHERE id = ?
             FOR UPDATE`,
            [id]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Journey not found." });
        }

        const journey = rows[0];

        if (journey.status !== "ASSIGNED") {
            await connection.rollback();
            return res.status(409).json({
                message: "Only assigned journeys can be cancelled."
            });
        }

        await connection.query(
            `SELECT id FROM drivers WHERE id = ? FOR UPDATE`,
            [journey.driver_id]
        );

        await connection.query(
            `UPDATE pickups SET status = 'CANCELLED' WHERE id = ?`,
            [id]
        );

        await connection.query(
            `UPDATE drivers SET availability = 'AVAILABLE' WHERE id = ?`,
            [journey.driver_id]
        );

        await connection.commit();

        res.json({
            message: "Journey cancelled. Driver is now available."
        });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Cancel journey error:", error);
        res.status(500).json({ message: "Failed to cancel journey." });

    } finally {
        if (connection) connection.release();
    }
});

module.exports = router;
