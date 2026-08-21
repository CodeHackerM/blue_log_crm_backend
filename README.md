# Blue Log CRM - Backend API

Backend REST API for Blue Log CRM built with Node.js, Express.js, MongoDB (Mongoose), JWT authentication, and Cloudinary.

## Features

- **Authentication & Authorization**: JWT token-based auth with role-based access control (RBAC).
- **Lead & Customer Management**: Full lead lifecycles, follow-up tracking, agreement generation, and client profiles.
- **Projects & Tasks**: Project management, milestone/task assignments, and status updates.
- **HR & Staff Management**: Staff profiles, daily attendance logging, and department tracking.
- **Services & Add-ons**: Service catalog and add-on pricing endpoints.
- **Settings & Dynamic Metadata**: Product types, lead statuses/sources, HR settings, and system roles.
- **File Uploads**: Cloudinary integration for documents and digital agreement signatures.

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express 5
- **Database**: MongoDB with Mongoose ODM
- **Security & Utilities**: Helmet, CORS, Morgan, Bcryptjs, JSONWebToken, Cloudinary

## Getting Started

### Prerequisites

- Node.js (v18+ recommended)
- MongoDB instance (local or MongoDB Atlas)

### Installation

1. Navigate to the server folder:
   ```bash
   cd server
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Update `.env` with your MongoDB URI, JWT secret, and Cloudinary credentials.

4. (Optional) Run database seed scripts:
   ```bash
   npm run seed
   npm run seed:services
   npm run seed:hr
   npm run seed:roles
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```
   The API will run at `http://localhost:5001`.
