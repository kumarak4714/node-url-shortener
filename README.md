# URL Shortener Service

A simple, fast, and idempotent URL shortener service built with Node.js, Express, and SQLite.

## How to Run
1. Clone the repository.
2. Run `npm install` to install dependencies.
3. Run `node server.js` to start the server on port 3000.

## API Documentation
### 1. Shorten a URL
* **Endpoint:** `POST /shorten`
* **Body:** `{ "longUrl": "https://www.example.com/some/very/long/path" }`
* **Response:** `{ "shortUrl": "http://localhost:3000/xyz123" }`

### 2. Redirect
* **Endpoint:** `GET /{shortCode}`
* **Response:** 301 Redirect to the original `longUrl`.

## Architecture & Reasoning

### 1. Idempotency
The requirement states that the same long URL should always map to the same short URL. To achieve this, the system queries the database for the `long_url` before generating a new code. If it exists, it returns the existing `short_code`. A `UNIQUE` constraint is also placed on the `long_url` column at the database level.

### 2. Short Code Generation & Collision Handling
* **Algorithm:** The system hashes the incoming long URL using SHA-256, converts it to a base64url string (which is URL-safe), and truncates it to 7 characters. 
* **Collision Strategy:** 7 characters in base64url provides $64^7$ (over 4 trillion) possible combinations. However, collisions can still happen. If the database throws a `UNIQUE constraint` error on the `short_code` column, the system catches the error, appends the current timestamp to the original URL, and re-hashes it to guarantee a unique fallback code.

### 3. Scalability (1 Million URLs)
* **Current Implementation:** SQLite is used for simplicity and ease of review. A lightweight relational database like SQLite can easily handle 1 million rows (which equates to roughly 100-200 MBs of storage). 
* **Production Trade-offs:** For a true production system exceeding 1 million URLs and requiring high availability, I would swap SQLite for a NoSQL database like MongoDB or DynamoDB for massive horizontal scalability, or PostgreSQL. 
* **Latency:** To ensure low latency for redirects, a caching layer (like Redis) should be placed in front of the database to cache frequently accessed `shortCode -> longUrl` mappings.