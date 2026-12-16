const express = require("express");
const pool = require("../config/db");
const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", verifyToken, async (req, res) => {

    try {
        const [rooms] = await pool.query(
            "SELECT * FROM rooms ORDER BY room_number"
        );

        res.json(rooms);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Server error"
        });
    }
});

// GET AVAILABLE ROOMS
router.get("/available", verifyToken, async (req, res) => {

    try {

        const [rooms] = await pool.query(
            `SELECT
                id,
                room_number,
                price,
                bed_type
             FROM rooms
             WHERE availability = 'AVAILABLE'
             AND cleaning_status = 'CLEAN'
             ORDER BY room_number`
        );

        res.json(rooms);

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Server error"
        });
    }
});

router.post("/", verifyToken, async (req, res) => {

    // Only ADMIN can add rooms
    if (req.user.role !== "ADMIN") {
        return res.status(403).json({
            message: "Access denied. Admin only."
        });
    }

    const {
        room_number,
        price,
        bed_type
    } = req.body;

    if (!room_number || !price || !bed_type) {
        return res.status(400).json({
            message: "Please provide all room details."
        });
    }

    try {

        const [result] = await pool.query(
            `INSERT INTO rooms
            (room_number, availability, cleaning_status, price, bed_type)
            VALUES (?, 'AVAILABLE', 'CLEAN', ?, ?)`,
            [
                room_number,
                price,
                bed_type
            ]
        );

        res.status(201).json({
            message: "Room added successfully.",
            room_id: result.insertId
        });

    } catch (error) {

        console.error(error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(400).json({
                message: "Room number already exists."
            });
        }

        res.status(500).json({
            message: "Server error."
        });
    }
});


// MARK ROOM AS CLEAN
router.patch("/:id/clean", verifyToken, async (req, res) => {

    // Both ADMIN and STAFF can mark a room as clean
    if (!["ADMIN", "STAFF"].includes(req.user.role)) {
        return res.status(403).json({
            message: "Access denied."
        });
    }

    const roomId = req.params.id;

    try {

        const [rooms] = await pool.query(
            "SELECT id FROM rooms WHERE id = ?",
            [roomId]
        );

        if (rooms.length === 0) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        await pool.query(
            `UPDATE rooms
             SET cleaning_status = 'CLEAN'
             WHERE id = ?`,
            [roomId]
        );

        res.json({
            message: "Room marked as clean successfully."
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Server error."
        });
    }
});


router.put("/:id", verifyToken, async (req, res) => {

    if (req.user.role !== "ADMIN") {
        return res.status(403).json({
            message: "Access denied. Admin only."
        });
    }

    const roomId = req.params.id;

    const {
        room_number,
        price,
        bed_type,
        cleaning_status
    } = req.body;

    if (!room_number || !price || !bed_type || !cleaning_status) {
        return res.status(400).json({
            message: "Please provide all room details."
        });
    }

    try {

        const [rooms] = await pool.query(
            "SELECT * FROM rooms WHERE id = ?",
            [roomId]
        );

        if (rooms.length === 0) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        await pool.query(
            `UPDATE rooms
             SET room_number = ?,
                 price = ?,
                 bed_type = ?,
                 cleaning_status = ?
             WHERE id = ?`,
            [
                room_number,
                price,
                bed_type,
                cleaning_status,
                roomId
            ]
        );

        res.json({
            message: "Room updated successfully."
        });

    } catch (error) {

        console.error(error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(400).json({
                message: "Room number already exists."
            });
        }

        res.status(500).json({
            message: "Server error."
        });
    }
});

// DELETE ROOM
router.delete("/:id", verifyToken, async (req, res) => {

    if (req.user.role !== "ADMIN") {
        return res.status(403).json({
            message: "Access denied. Admin only."
        });
    }

    const roomId = req.params.id;

    try {

        const [rooms] = await pool.query(
            "SELECT * FROM rooms WHERE id = ?",
            [roomId]
        );

        if (rooms.length === 0) {
            return res.status(404).json({
                message: "Room not found."
            });
        }

        const room = rooms[0];

        if (room.availability === "OCCUPIED") {
            return res.status(400).json({
                message: "Occupied room cannot be deleted."
            });
        }

        await pool.query(
            "DELETE FROM rooms WHERE id = ?",
            [roomId]
        );

        res.json({
            message: "Room deleted successfully."
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Server error."
        });
    }
});

module.exports = router;