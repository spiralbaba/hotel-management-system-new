
const customersTableBody =
    document.getElementById("customersTableBody");

const message =
    document.getElementById("message");

const checkInButton =
    document.getElementById("checkInButton");

const checkInMessage =
    document.getElementById("checkInMessage");

const customerSearch =
    document.getElementById("customerSearch");

let currentCustomers = [];


// CHECK-IN MESSAGE

function showCheckInMessage(text, type = "error") {

    checkInMessage.textContent = text;
    checkInMessage.className = `${type}-message`;

}


// CHECK IN CUSTOMER

checkInButton.addEventListener("click", async () => {

    showCheckInMessage("", "");

    const documentType =
        document.getElementById("documentType").value;

    const documentNumber =
        document.getElementById("documentNumber").value.trim();

    const name =
        document.getElementById("customerName").value.trim();

    const age =
        document.getElementById("customerAge").value;

    const gender =
        document.getElementById("customerGender").value;

    const country =
        document.getElementById("customerCountry").value.trim();

    const roomId =
        document.getElementById("customerRoom").value;

    const amountPaid =
        document.getElementById("customerDeposit").value;


    // REQUIRED FIELD VALIDATION

    if (
        !documentType ||
        !documentNumber ||
        !name ||
        !age ||
        !gender ||
        !country ||
        !roomId
    ) {

        showCheckInMessage(
            "Please fill all customer details."
        );

        return;
    }


    // AGE VALIDATION

    if (
        !Number.isInteger(Number(age)) ||
        Number(age) <= 0
    ) {

        showCheckInMessage(
            "Please enter a valid age."
        );

        return;
    }


    // NAME VALIDATION

    if (!/^[a-zA-Z\s.'-]+$/.test(name)) {

        showCheckInMessage(
            "Please enter a valid customer name."
        );

        return;
    }


    // DOCUMENT NUMBER VALIDATION

    if (!/^[a-zA-Z0-9/-]+$/.test(documentNumber)) {

        showCheckInMessage(
            "Please enter a valid document number."
        );

        return;
    }


    // DEPOSIT VALIDATION

    if (
        amountPaid.trim() === "" ||
        !Number.isFinite(Number(amountPaid)) ||
        Number(amountPaid) < 0
    ) {

        showCheckInMessage(
            "Please enter a valid deposit amount."
        );

        return;
    }


    try {

        checkInButton.disabled = true;
        checkInButton.textContent = "Checking In...";

        const response = await fetch(
            "/api/customers/check-in",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    document_type: documentType,
                    document_number: documentNumber,
                    name: name,
                    age: age,
                    gender: gender,
                    country: country,
                    room_id: roomId,
                    amount_paid: amountPaid
                })
            }
        );


        const data = await response.json();


        if (!response.ok) {

            showCheckInMessage(
                data.message || "Unable to check in customer."
            );

            return;
        }


        showCheckInMessage(
            "Customer checked in successfully.",
            "success"
        );


        // RESET FORM

        document.getElementById("documentType").selectedIndex = 0;
        document.getElementById("documentNumber").value = "";
        document.getElementById("customerName").value = "";
        document.getElementById("customerAge").value = "";
        document.getElementById("customerGender").selectedIndex = 0;
        document.getElementById("customerCountry").value = "";
        document.getElementById("customerRoom").value = "";
        document.getElementById("customerDeposit").value = "0";


        // REFRESH CUSTOMERS AND ROOMS

        await Promise.all([
            loadCustomers(),
            loadAvailableRooms()
        ]);


    } catch (error) {

        console.error("Check-in error:", error);

        showCheckInMessage(
            "Server error. Unable to check in customer."
        );

    } finally {

        checkInButton.disabled = false;
        checkInButton.textContent = "Check In";

    }

});


// LOAD CUSTOMERS

async function loadCustomers() {

    customersTableBody.innerHTML = `
        <tr>
            <td colspan="10" class="table-message">
                Loading customers...
            </td>
        </tr>
    `;

    message.textContent = "";

    try {

        const response = await fetch("/api/customers");

        if (!response.ok) {

            throw new Error("Unable to load customers.");
        }


        const customers = await response.json();

        currentCustomers = customers;

        renderCustomers(currentCustomers);


    } catch (error) {

        console.error("Customer loading error:", error);

        currentCustomers = [];

        customersTableBody.innerHTML = `
            <tr>
                <td colspan="10" class="table-message">
                    Unable to load customers. Please try again.
                </td>
            </tr>
        `;

    }

}


// RENDER CUSTOMERS

function renderCustomers(customers) {

    customersTableBody.innerHTML = "";


    if (customers.length === 0) {

        customersTableBody.innerHTML = `
            <tr>
                <td colspan="10" class="table-message">
                    No matching customers found.
                </td>
            </tr>
        `;

        return;
    }


    customers.forEach((customer) => {

        const row = document.createElement("tr");


        const customerDetails = [
            customer.name,
            customer.age,
            customer.document_type,
            customer.document_number,
            customer.gender,
            customer.country,
            customer.room_number,
            customer.check_in_time,
            `₹${Number(customer.amount_paid).toLocaleString("en-IN")}`
        ];


        customerDetails.forEach((detail) => {

            const cell = document.createElement("td");

            cell.textContent = detail ?? "";

            row.appendChild(cell);

        });


        // CHECKOUT BUTTON

        const actionCell = document.createElement("td");

        const checkoutButton =
            document.createElement("button");

        checkoutButton.textContent = "Checkout";

        checkoutButton.addEventListener("click", () => {

            checkoutCustomer(customer.id, checkoutButton);

        });

        actionCell.appendChild(checkoutButton);

        row.appendChild(actionCell);


        customersTableBody.appendChild(row);

    });

}


// CUSTOMER SEARCH

customerSearch.addEventListener("input", () => {

    const searchTerm =
        customerSearch.value.trim().toLowerCase();

    const filteredCustomers = currentCustomers.filter(
        (customer) => {

            return (
                String(customer.name ?? "").toLowerCase().includes(searchTerm) ||
                String(customer.document_number ?? "").toLowerCase().includes(searchTerm) ||
                String(customer.room_number ?? "").toLowerCase().includes(searchTerm)
            );

        }
    );

    renderCustomers(filteredCustomers);

});


// FETCH CHECKOUT BILL

async function getCheckoutBill(customerId) {

    const response = await fetch(
        `/api/customers/checkout-bill/${customerId}`
    );

    const bill = await response.json();

    if (!response.ok) {

        throw new Error(
            bill.message || "Unable to calculate checkout bill."
        );
    }

    return bill;

}


// DISPLAY BILL

function displayCheckoutBill(bill) {

    alert(
        `Checkout Bill\n\n` +
        `Customer: ${bill.name}\n` +
        `Room: ${bill.room_number}\n` +
        `Daily Charge: ₹${bill.room_price}\n` +
        `Billable Days: ${bill.billable_days}\n` +
        `Total Amount: ₹${bill.total_amount}\n` +
        `Amount Paid: ₹${bill.amount_paid}\n` +
        `Pending Amount: ₹${bill.pending_amount}`
    );

}


// CHECKOUT CUSTOMER

async function checkoutCustomer(customerId, checkoutButton) {

    if (!checkoutButton || checkoutButton.disabled) {
        return;
    }

    checkoutButton.disabled = true;
    checkoutButton.textContent = "Processing...";


    try {

        // GET LATEST BILL

        let bill = await getCheckoutBill(customerId);


        // DISPLAY BILL

        displayCheckoutBill(bill);


        // COLLECT PENDING PAYMENT

        if (Number(bill.pending_amount) > 0) {

            const pendingAmount =
                Number(bill.pending_amount);

            const paymentInput = prompt(
                `Pending Amount: ₹${pendingAmount}\n\n` +
                `Enter additional payment amount:`
            );


            if (paymentInput === null) {
                return;
            }


            const paymentAmount =
                Number(paymentInput);


            // PAYMENT VALIDATION

            if (
                !Number.isFinite(paymentAmount) ||
                paymentAmount <= 0
            ) {

                alert(
                    "Please enter a valid payment amount."
                );

                return;
            }


            if (paymentAmount > pendingAmount) {

                alert(
                    `Payment cannot exceed the pending amount of ₹${pendingAmount}.`
                );

                return;
            }


            // RECORD PAYMENT

            const paymentResponse = await fetch(
                `/api/customers/${customerId}/payment`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        amount: paymentAmount
                    })
                }
            );


            const paymentData =
                await paymentResponse.json();


            if (!paymentResponse.ok) {

                alert(
                    paymentData.message ||
                    "Unable to process payment."
                );

                return;
            }


            alert("Additional payment recorded successfully.");


            // FETCH UPDATED BILL

            bill = await getCheckoutBill(customerId);


            displayCheckoutBill(bill);


            // CHECK REMAINING PAYMENT

            if (Number(bill.pending_amount) > 0) {

                alert(
                    `Payment recorded successfully.\n\n` +
                    `Remaining Pending Amount: ₹${bill.pending_amount}\n\n` +
                    `Please collect the remaining amount before checkout.`
                );

                return;
            }

        }


        // BLOCK CHECKOUT IF PAYMENT IS PENDING

        if (Number(bill.pending_amount) > 0) {

            alert(
                "Checkout is blocked because payment is pending."
            );

            return;
        }


        // CONFIRM CHECKOUT

        const confirmCheckout = confirm(
            `The bill is fully paid.\n\n` +
            `Customer: ${bill.name}\n` +
            `Total Bill: ₹${bill.total_amount}\n\n` +
            `Are you sure you want to checkout this customer?`
        );


        if (!confirmCheckout) {
            return;
        }


        // PERFORM CHECKOUT

        const response = await fetch(
            `/api/customers/check-out/${customerId}`,
            {
                method: "POST"
            }
        );


        const data = await response.json();


        if (!response.ok) {

            alert(
                data.message || "Unable to checkout customer."
            );

            return;
        }


        alert("Customer checked out successfully.");


        // REFRESH CUSTOMERS AND ROOMS

        await Promise.all([
            loadCustomers(),
            loadAvailableRooms()
        ]);


    } catch (error) {

        console.error("Checkout error:", error);

        alert(
            error.message ||
            "Unable to process checkout."
        );

    } finally {

        checkoutButton.disabled = false;
        checkoutButton.textContent = "Checkout";

    }

}


// LOAD AVAILABLE ROOMS

async function loadAvailableRooms() {

    const customerRoom =
        document.getElementById("customerRoom");

    customerRoom.innerHTML = `
        <option value="">Loading available rooms...</option>
    `;

    customerRoom.disabled = true;


    try {

        const response =
            await fetch("/api/rooms/available");


        if (!response.ok) {

            throw new Error("Unable to load rooms.");
        }


        const rooms = await response.json();


        if (rooms.length === 0) {

            customerRoom.innerHTML = `
                <option value="">No clean, available rooms</option>
            `;

            return;
        }


        customerRoom.innerHTML = `
            <option value="">Select Room</option>
        `;


        rooms.forEach((room) => {

            const option =
                document.createElement("option");

            option.value = room.id;

            option.textContent =
                `Room ${room.room_number} - ₹${room.price} - ${room.bed_type}`;

            customerRoom.appendChild(option);

        });


    } catch (error) {

        console.error("Available rooms loading error:", error);

        customerRoom.innerHTML = `
            <option value="">Unable to load rooms</option>
        `;

    } finally {

        customerRoom.disabled = false;

    }

}


// INITIAL LOAD

loadCustomers();
loadAvailableRooms();
