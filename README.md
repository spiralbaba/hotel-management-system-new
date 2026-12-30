# Hotel Management System

A web-based Hotel Management System designed to simplify and manage day-to-day hotel operations through a centralized platform.

Built using **Node.js, Express.js, MySQL, HTML, CSS, and JavaScript**, the application provides secure authentication and role-based access for hotel administrators and staff.

## Project Overview

The Hotel Management System is an employee-focused application that helps manage hotel operations efficiently. It provides separate access permissions for administrators and staff members, ensuring that users can access only the features permitted by their roles.

The application includes modules for room management, customer management, employee management, driver management, pickup and drop services, and departmental management.

## Technology Stack

| Category | Technologies |
|---|---|
| Backend | Node.js, Express.js |
| Frontend | HTML5, CSS3, JavaScript |
| Database | MySQL |
| Database Driver | MySQL2 |
| Authentication | JWT, HTTP-only Cookies |
| Password Security | Bcrypt |
| API Testing | Postman |
| Development Tools | VS Code, Git, GitHub |
| Deployment | Railway |

## Key Features

### 1. Authentication and Authorization
- Secure login using username and password.
- Password hashing using Bcrypt.
- JWT-based authentication using HTTP-only cookies.
- Role-based access control for Admin and Staff.
- Protected pages and API endpoints.

### 2. Dashboard
- Centralized dashboard for hotel operations.
- Easy navigation between management modules.
- Organized interface for accessing application features.

### 3. Room Management
- View room information and availability.
- Add, update, and delete room records (Admin only).
- Mark rooms as clean.
- Automatic room status updates after customer checkout.
- Retrieve available and clean rooms for allocation.

### 4. Customer Management
- Add and manage customer records.
- Allocate available rooms.
- Track customer check-in and check-out.
- Calculate room charges based on the billing policy.
- Manage payments and pending balances.

### 5. Employee Management
- Manage employee records.
- Add, update, view, and delete employee information.
- Maintain employee-related information.

### 6. Driver Management
- Manage driver records.
- View driver availability.
- Automatically update driver status based on active pickup/drop assignments.

### 7. Pickup and Drop Management
- Create pickup and drop service requests.
- Assign drivers to service requests.
- Support hotel customers and standalone guests.
- Track service status throughout the journey.

### 8. Department Management
- Manage hotel departments.
- Maintain department-related information.

### 9. Customer History
- Maintain records of completed customer stays.
- Store settled billing and payment information.
- Access previous customer transaction records.

### 10. Automated Room Cleaning
- Background scheduled job using Node-Cron.
- Automatically updates room cleaning status according to the configured schedule.

## Role-Based Access Control

The application supports two user roles:

| Feature | Admin | Staff |
|---|:---:|:---:|
| Dashboard | ✓ | ✓ |
| View Rooms | ✓ | ✓ |
| Add / Modify / Delete Rooms | ✓ | — |
| Mark Rooms Clean | ✓ | ✓ |
| Customer Management | ✓ | ✓ |
| Employee Management | ✓ | — |
| Driver Management | ✓ | ✓ |
| Pickup / Drop Management | ✓ | ✓ |
| Department Management | ✓ | — |
| Customer History | ✓ | — |

Authorization is enforced at the backend level, not just by hiding interface elements.

## Project Structure

```text
hotel-management-system/
│
├── config/
│   └── db.js
│
├── middleware/
│   ├── authMiddleware.js
│   └── pageAuthMiddleware.js
│
├── routes/
│   ├── authRoutes.js
│   ├── roomRoutes.js
│   ├── customerRoutes.js
│   ├── employeeRoutes.js
│   ├── driverRoutes.js
│   ├── pickupRoutes.js
│   └── departmentRoutes.js
│
├── public/
│   ├── login.html
│   ├── login.js
│   ├── styles.css
│   └── ...
│
├── protected/
│   ├── dashboard.html
│   ├── rooms.html
│   ├── customers.html
│   ├── employees.html
│   ├── drivers.html
│   ├── departments.html
│   ├── pickup-drop.html
│   └── history.html
│
├── roomCleaningJob.js
├── server.js
├── package.json
├── package-lock.json
├── .env.example
└── .gitignore
```

## Installation and Setup

Follow these steps to run the project locally.

### Prerequisites

Make sure the following are installed:

- Node.js (version 20 or above)
- MySQL Server
- Git
- Visual Studio Code (recommended)

### 1. Clone the Repository

```bash
git clone https://github.com/spiralbaba/hotel-management-system-new.git
```

### 2. Navigate to the Project Directory

```bash
cd hotel-management-system-new
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory and configure the following variables:

```env
DB_HOST=localhost
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
DB_NAME=hotel_management_system
DB_PORT=3306

JWT_SECRET=your_secure_random_secret
```

Update the database credentials according to your local MySQL configuration.

**Important:** Never commit your `.env` file or expose database credentials and JWT secrets publicly.

### 5. Configure the Database

The database schema is provided in the repository under:

`database/schema.sql`

Follow these steps to configure the database:

1. Open MySQL Workbench and connect to your local MySQL Server.
2. Create the database:

```sql
CREATE DATABASE hotel_management_system;
```

3. Select the newly created database.
4. Navigate to **Server → Data Import**.
5. Select **Import from Self-Contained File**.
6. Browse and select `database/schema.sql` from the cloned repository.
7. Under Default Target Schema, select `hotel_management_system`.
8. Click **Start Import**.

Once the import is complete, the required database tables and relationships will be available.

**Note:** The repository provides the database structure only. No actual customer, employee, or transaction records are included.

### 6. Start the Application

```bash
npm start
```

The application will run locally at:

http://localhost:3000

Open the URL in your browser to access the login page.

## API Modules

The application provides REST API endpoints organized into separate Express.js route modules.

| API Route | Responsibility |
|---|---|
| `/api/auth` | Authentication and authorization |
| `/api/rooms` | Room operations |
| `/api/customers` | Customer operations |
| `/api/employees` | Employee operations |
| `/api/drivers` | Driver operations |
| `/api/pickups` | Pickup and drop operations |
| `/api/departments` | Department operations |

## Security

The application incorporates the following security practices:

- Password hashing using Bcrypt.
- JWT-based authentication.
- HTTP-only cookies for authentication tokens.
- Backend middleware for protected routes.
- Role-based API authorization.
- Environment variables for sensitive configuration.
- Database access through parameterized queries.

## Deployment

The application is deployed using **Railway**.

- Source code: GitHub
- Backend hosting: Railway
- Database hosting: Railway MySQL
- Deployment workflow: GitHub repository connected to Railway for automatic deployments.

Updates pushed to the configured GitHub branch trigger the Railway deployment process.

## Testing

API endpoints and application functionality were tested using Postman and browser-based testing.

Testing covered:

- Authentication and protected routes.
- Admin and Staff permissions.
- Room and customer operations.
- Employee and driver management.
- Pickup and drop workflows.
- Payment and checkout operations.
- Database integration.

## Future Enhancements

Potential improvements include:

- Enhanced reporting and analytics.
- Dashboard performance insights.
- Additional operational reports.
- Improved notification functionality.

## Author

**Rohit Kumar**

GitHub: https://github.com/spiralbaba

Deployed link: https://hotel-management-system-new-production.up.railway.app/login.html

---

*Developed to simplify hotel operations through secure, centralized, and efficient management.*