# BookStore API

A robust Node.js and MySQL-based bookstore management system featuring secure file uploads, image type validation, and caching.

## Prerequisites

Before you begin, ensure you have the following installed:
* [Node.js](https://nodejs.org) (v16+ recommended)
* [MySQL](https://mysql.com)

## Installation & Setup

1. **Database Setup**
   * Create an empty MySQL database named `bookstore` (or the name you prefer).
   * *Optional:* Enable the auto-create database feature in your `.env` as described in the `.env.example`.

2. **Environment Configuration**
   * Copy the example environment file:
     ```bash
     cp .env.example .env
     ```
   * Open `.env` and fill in your MySQL credentials (`DB_USER`, `DB_PASS`, `DB_NAME`) and other configuration values.

3. **Install Dependencies**
   ```bash
   npm install
   ```

## Running the App

### Development Mode
Runs the server with `nodemon` for automatic restarts on file changes:
```bash
npm run dev
```

### Production Mode
```bash
npm start
```
The server will be available at `http://localhost:5555` (or your configured `PORT`).

## Testing
Run the test suite sequentially to ensure database and file system stability:
```bash
npm test
```

## Key Features
* **Secure Uploads**: Image validation via magic bytes (JPEG, PNG, WebP).
* **Role-based Access**: Admin and Customer roles.
* **Smart Caching**: Optimized book listing with cache invalidation.
* **Reliable Transactions**: Automatic rollback of database rows and physical files on upload failure.

## Scripts
* `npm start`: Starts the production server.
* `npm run dev`: Starts the development server with file watching.
* `npm test`: Runs Jest tests with `--runInBand` and `--forceExit`.
