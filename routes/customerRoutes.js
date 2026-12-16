const express = require("express");
const pool = require("../config/db");
const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();


// ==================================================
// COMMON BILLING FUNCTION
// Billing cutoff: 12:01 PM IST
// Minimum charge: 1 day
// ==================================================

function calculateBillableDays(checkInTime, checkoutTime) {

    const checkIn = new Date(checkInTime);
    const checkout = new Date(checkoutTime);

    if (
        Number.isNaN(checkIn.getTime()) ||
        Number.isNaN(checkout.getTime()) ||
        checkout < checkIn
    ) {
        throw new Error("Invalid check-in or checkout date.");
    }

    function getISTDateParts(date) {

        const parts = new Intl.DateTimeFormat("en-IN", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).formatToParts(date);

        const values = {};

        parts.forEach((part) => {
            values[part.type] = part.value;
        });

        return {
            year: Number(values.year),
            month: Number(values.month),
            day: Number(values.day)
        };
    }

    const checkInParts = getISTDateParts(checkIn);
    const checkoutParts = getISTDateParts(checkout);

    let currentDate = new Date(
        Date.UTC(
            checkInParts.year,
            checkInParts.month - 1,
            checkInParts.day
        )
    );

    const endDate = new Date(
        Date.UTC(
            checkoutParts.year,
            checkoutParts.month - 1,
            checkoutParts.day
        )
    );

    let cutoffCrossings = 0;

    // 12:01 PM IST = 06:31 AM UTC
    const cutoffHourUTC = 6;
    const cutoffMinuteUTC = 31;

    while (currentDate <= endDate) {

        const cutoffTime = Date.UTC(
            currentDate.getUTCFullYear(),
            currentDate.getUTCMonth(),
            currentDate.getUTCDate(),
            cutoffHourUTC,
            cutoffMinuteUTC
        );

        // Count only billing cutoffs crossed during the stay
        if (
            cutoffTime > checkIn.getTime() &&
            cutoffTime <= checkout.getTime()
        ) {
            cutoffCrossings++;
        }

        // Move to the next calendar date
        currentDate.setUTCDate(
            currentDate.getUTCDate() + 1
        );
    }

    // Minimum billable duration is one day
    return Math.max(1, cutoffCrossings + 1);
}


// ==================================================
// GET CURRENT CUSTOMERS
// ==================================================

router.get("/", verifyToken, async (req, res) => {

    try {

        const [customers] = await pool.query(
            `SELECT
                customers.id,
                customers.document_type,
                customers.document_number,
                customers.name,
                customers.age,
                customers.gender,
                customers.country,
                rooms.room_number,
                customers.check_in_time,
                customers.amount_paid
             FROM customers
             INNER JOIN rooms
                ON customers.room_id = rooms.id
             ORDER BY customers.check_in_time DESC`
        );

        res.json(customers);

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Server error."
        });
    }
});

// ==================================================
// GET CUSTOMER HISTORY (ADMIN ONLY)
// ==================================================

router.get("/history", verifyToken, async (req, res) => {

    // Admin-only access
    if (req.user.role !== "ADMIN") {
        return res.status(403).json({
            message: "Access denied. Admin privileges required."
        });
    }

    try {

        const {
            search = "",
            from = "",
            to = "",
            page = 1,
            limit = 10
        } = req.query;

        // Validate pagination
        const pageNumber = Number(page);
        const limitNumber = Number(limit);

        if (
            !Number.isInteger(pageNumber) ||
            pageNumber < 1 ||
            !Number.isInteger(limitNumber) ||
            limitNumber < 1 ||
            limitNumber > 100
        ) {
            return res.status(400).json({
                message: "Invalid pagination parameters."
            });
        }

        // Validate date format
        const isValidDate = (date) => {
            if (!date) return true;

            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
                return false;
            }

            const parsedDate = new Date(`${date}T00:00:00Z`);

            return !isNaN(parsedDate.getTime()) &&
                parsedDate.toISOString().slice(0, 10) === date;
        };

        if (!isValidDate(from) || !isValidDate(to)) {
            return res.status(400).json({
                message: "Invalid date format. Use YYYY-MM-DD."
            });
        }

        if (from && to && from > to) {
            return res.status(400).json({
                message: "From date cannot be later than To date."
            });
        }

        // Build dynamic filters
        const conditions = [];
        const params = [];

        if (search.trim()) {

            conditions.push(`
                (
                    name LIKE ?
                    OR document_number LIKE ?
                    OR room_number LIKE ?
                )
            `);

            const searchValue = `%${search.trim()}%`;

            params.push(
                searchValue,
                searchValue,
                searchValue
            );
        }

        if (from) {
            conditions.push("DATE(check_out_time) >= ?");
            params.push(from);
        }

        if (to) {
            conditions.push("DATE(check_out_time) <= ?");
            params.push(to);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        // Get total matching records
        const [countResult] = await pool.query(
            `SELECT COUNT(*) AS total
             FROM customer_history
             ${whereClause}`,
            params
        );

        const totalRecords = countResult[0].total;

        const offset = (pageNumber - 1) * limitNumber;

        // Get paginated history
        const [history] = await pool.query(
            `SELECT
                history_id,
                document_type,
                document_number,
                name,
                age,
                gender,
                country,
                room_number,
                check_in_time,
                check_out_time,
                room_price,
                billable_days,
                total_amount,
                amount_paid,
                refund_amount,
                refund_status
             FROM customer_history
             ${whereClause}
             ORDER BY check_out_time DESC
             LIMIT ? OFFSET ?`,
            [...params, limitNumber, offset]
        );

        res.json({
            data: history,
            pagination: {
                currentPage: pageNumber,
                limit: limitNumber,
                totalRecords,
                totalPages: Math.ceil(totalRecords / limitNumber)
            }
        });

    } catch (error) {

        console.error("Customer history error:", error);

        res.status(500).json({
            message: "Server error while fetching customer history."
        });
    }
});

// ==================================================
// CHECK IN CUSTOMER
// ==================================================

router.post("/check-in", verifyToken, async (req, res) => {

    const {
        document_type,
        document_number,
        name,
        age,
        gender,
        country,
        room_id,
        amount_paid
    } = req.body;

    const ageValue = Number(age);
    const amountPaid = Number(amount_paid);

    if (
        !document_type ||
        !document_number ||
        !name ||
        !age ||
        !gender ||
        !country ||
        !room_id ||
        amount_paid === undefined ||
        !Number.isFinite(ageValue) ||
        ageValue <= 0 ||
        !Number.isFinite(amountPaid) ||
        amountPaid < 0
    ) {
        return res.status(400).json({
            message: "Please provide valid customer details."
        });
    }

    let connection;

    try {

        connection = await pool.getConnection();

        await connection.beginTransaction();

        // Check whether the room exists and is available
        const [rooms] = await connection.query(
            `SELECT id, availability, cleaning_status, price
             FROM rooms
             WHERE id = ?
             FOR UPDATE`,
            [room_id]
        );

        if (rooms.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                message: "Room not found."
            });
        }

        if (rooms[0].availability !== "AVAILABLE") {

            await connection.rollback();

            return res.status(400).json({
                message: "Selected room is not available."
            });
        }

        if (rooms[0].cleaning_status !== "CLEAN") {

            await connection.rollback();

            return res.status(400).json({
                message: "Selected room requires cleaning."
            });
        }

        // Create customer
        await connection.query(
            `INSERT INTO customers
            (
                document_type,
                document_number,
                name,
                age,
                gender,
                country,
                room_id,
                room_price,
                amount_paid
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                document_type,
                document_number,
                name,
                ageValue,
                gender,
                country,
                room_id,
                rooms[0].price,
                amountPaid
            ]
        );

        // Mark room as occupied
        await connection.query(
            `UPDATE rooms
             SET availability = 'OCCUPIED'
             WHERE id = ?`,
            [room_id]
        );

        await connection.commit();

        res.status(201).json({
            message: "Customer checked in successfully."
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error(error);

        res.status(500).json({
            message: "Server error."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});


// ==================================================
// GET CHECKOUT BILL PREVIEW
// ==================================================

router.get("/checkout-bill/:id", verifyToken, async (req, res) => {

    const customerId = req.params.id;

    try {

        const [customers] = await pool.query(
            `SELECT
                customers.id,
                customers.name,
                customers.room_price,
                customers.amount_paid,
                customers.check_in_time,
                rooms.room_number
             FROM customers
             INNER JOIN rooms
                ON customers.room_id = rooms.id
             WHERE customers.id = ?`,
            [customerId]
        );

        if (customers.length === 0) {

            return res.status(404).json({
                message: "Customer not found."
            });
        }

        const customer = customers[0];

        // Current checkout time
        const checkoutTime = new Date();

        // Calculate billable days using the common function
        const billableDays = calculateBillableDays(
            customer.check_in_time,
            checkoutTime
        );

        const roomPrice = Number(customer.room_price);
        const amountPaid = Number(customer.amount_paid);

        const totalAmount = Number(
            (billableDays * roomPrice).toFixed(2)
        );

        const pendingAmount = Number(
            Math.max(0, totalAmount - amountPaid).toFixed(2)
        );

        res.json({
            customer_id: customer.id,
            name: customer.name,
            room_number: customer.room_number,
            room_price: roomPrice,
            billable_days: billableDays,
            total_amount: totalAmount,
            amount_paid: amountPaid,
            pending_amount: pendingAmount
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Server error."
        });
    }
});


// ==================================================
// COLLECT CUSTOMER PAYMENT
// ==================================================

router.post("/:id/payment", verifyToken, async (req, res) => {

    const customerId = req.params.id;

    const paymentAmount = Number(
        Number(req.body.amount).toFixed(2)
    );

    if (
        !Number.isFinite(paymentAmount) ||
        paymentAmount <= 0
    ) {
        return res.status(400).json({
            message: "Please enter a valid payment amount."
        });
    }

    let connection;

    try {

        connection = await pool.getConnection();

        await connection.beginTransaction();

        // Lock customer record
        const [customers] = await connection.query(
            `SELECT *
             FROM customers
             WHERE id = ?
             FOR UPDATE`,
            [customerId]
        );

        if (customers.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                message: "Customer not found."
            });
        }

        const customer = customers[0];

        const checkInTime = new Date(
            customer.check_in_time
        );

        const checkoutTime = new Date();

        const roomPrice = Number(customer.room_price);
        const amountPaid = Number(customer.amount_paid);

        if (
            !Number.isFinite(roomPrice) ||
            !Number.isFinite(amountPaid) ||
            roomPrice <= 0 ||
            amountPaid < 0
        ) {
            throw new Error("Invalid room price or payment amount.");
        }

        // Calculate current bill
        const billableDays = calculateBillableDays(
            checkInTime,
            checkoutTime
        );

        const totalAmount = Number(
            (roomPrice * billableDays).toFixed(2)
        );

        const pendingAmount = Number(
            Math.max(0, totalAmount - amountPaid).toFixed(2)
        );

        // Prevent payment beyond the pending amount
        if (paymentAmount > pendingAmount) {

            await connection.rollback();

            return res.status(400).json({
                message: "Payment amount exceeds the pending balance.",
                pending_amount: pendingAmount
            });
        }

        // Update customer payment
        await connection.query(
            `UPDATE customers
             SET amount_paid = amount_paid + ?
             WHERE id = ?`,
            [paymentAmount, customerId]
        );

        await connection.commit();

        res.json({
            message: "Payment recorded successfully.",
            total_amount: totalAmount,
            previous_amount_paid: amountPaid,
            payment_received: paymentAmount,
            amount_paid: Number(
                (amountPaid + paymentAmount).toFixed(2)
            ),
            pending_amount: Number(
                (pendingAmount - paymentAmount).toFixed(2)
            )
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error(error);

        res.status(500).json({
            message: "Server error."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});


// ==================================================
// CHECK OUT CUSTOMER
// ==================================================

router.post("/check-out/:id", verifyToken, async (req, res) => {

    const customerId = req.params.id;

    let connection;

    try {

        connection = await pool.getConnection();

        await connection.beginTransaction();

        // Get customer and room details
        const [customers] = await connection.query(
            `SELECT
                customers.*,
                rooms.room_number
             FROM customers
             INNER JOIN rooms
                ON customers.room_id = rooms.id
             WHERE customers.id = ?
             FOR UPDATE`,
            [customerId]
        );

        if (customers.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                message: "Customer not found."
            });
        }

        const customer = customers[0];

        const checkInTime = new Date(
            customer.check_in_time
        );

        const checkoutTime = new Date();

        if (
            Number.isNaN(checkInTime.getTime()) ||
            Number.isNaN(checkoutTime.getTime())
        ) {
            throw new Error("Invalid customer date.");
        }

        const roomPrice = Number(customer.room_price);
        const amountPaid = Number(customer.amount_paid);

        if (
            !Number.isFinite(roomPrice) ||
            !Number.isFinite(amountPaid) ||
            roomPrice <= 0 ||
            amountPaid < 0
        ) {
            throw new Error("Invalid room price or payment amount.");
        }

        // Calculate billable days using the common function
        const billableDays = calculateBillableDays(
            checkInTime,
            checkoutTime
        );

        const totalAmount = Number(
            (roomPrice * billableDays).toFixed(2)
        );

        const pendingAmount = Number(
            Math.max(0, totalAmount - amountPaid).toFixed(2)
        );

        // Block checkout if payment is pending
        if (pendingAmount > 0) {

            await connection.rollback();

            return res.status(400).json({
                message: "Checkout blocked. Please collect the pending payment.",
                bill: {
                    customer_name: customer.name,
                    room_number: customer.room_number,
                    room_price: roomPrice,
                    billable_days: billableDays,
                    total_amount: totalAmount,
                    amount_paid: amountPaid,
                    pending_amount: pendingAmount
                }
            });
        }

        // Calculate excess payment
        const refundAmount = Math.max(0, amountPaid - totalAmount);

        const refundStatus = refundAmount > 0
            ? "PENDING"
            : "NOT_REQUIRED";

        // Save completed stay in customer history
        await connection.query(
            `INSERT INTO customer_history
            (
                document_type,
                document_number,
                name,
                age,
                gender,
                country,
                room_number,
                check_in_time,
                check_out_time,
                room_price,
                billable_days,
                total_amount,
                amount_paid,
                refund_amount,
                refund_status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                customer.document_type,
                customer.document_number,
                customer.name,
                customer.age,
                customer.gender,
                customer.country,
                customer.room_number,
                customer.check_in_time,
                checkoutTime,
                roomPrice,
                billableDays,
                totalAmount,
                amountPaid,
                refundAmount,
                refundStatus
            ]
        );

        // Release room and mark it dirty
        await connection.query(
            `UPDATE rooms
             SET availability = 'AVAILABLE',
                 cleaning_status = 'DIRTY'
             WHERE id = ?`,
            [customer.room_id]
        );

        // Remove customer from active stays
        await connection.query(
            `DELETE FROM customers
             WHERE id = ?`,
            [customerId]
        );

        await connection.commit();

        res.json({
            message: "Customer checked out successfully.",
            bill: {
                total_amount: totalAmount,
                amount_paid: amountPaid,
                pending_amount: 0
            }
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error(error);

        res.status(500).json({
            message: "Server error."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});


// ==================================================
// EXPORT ROUTER
// ==================================================

module.exports = router;