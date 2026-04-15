const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');

const app = express();
const PORT = 3000;

// Simple welcome message for the root path
app.get('/', (req, res) => {
    res.send('Welcome to the URL Shortener API! Use POST /shorten to create a short URL.');
});

// Need this to read JSON from the request body
app.use(express.json());

// Set up SQLite (saves locally to urls.db)
const db = new sqlite3.Database('./urls.db');

// Make sure our urls table exists on startup
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS urls (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        long_url TEXT UNIQUE,
        short_code TEXT UNIQUE
    )`);
});

// Hash the URL to get a 7-character short code
function generateShortCode(url) {
    return crypto.createHash('sha256').update(url).digest('base64url').substring(0, 7);
}

// POST /shorten - Handles making the URL short
app.post('/shorten', (req, res) => {
    const { longUrl } = req.body;
    
    if (!longUrl) {
        return res.status(400).json({ error: 'longUrl is required' });
    }

    // Check if we already shortened this one so we don't duplicate
    db.get(`SELECT short_code FROM urls WHERE long_url = ?`, [longUrl], (err, row) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        
        // Found it, just return the old one
        if (row) {
            return res.json({ shortUrl: `http://localhost:${PORT}/${row.short_code}` });
        }

        let shortCode = generateShortCode(longUrl);

        // Save to DB
        db.run(`INSERT INTO urls (long_url, short_code) VALUES (?, ?)`, [longUrl, shortCode], function(err) {
            if (err) {
                // Handle rare hash collisions by tacking on a timestamp and retrying
                if (err.message.includes('UNIQUE constraint failed: urls.short_code')) {
                    shortCode = generateShortCode(longUrl + Date.now()); 
                    
                    db.run(`INSERT INTO urls (long_url, short_code) VALUES (?, ?)`, [longUrl, shortCode], function(err2) {
                        if (err2) return res.status(500).json({ error: 'Collision resolution failed' });
                        return res.json({ shortUrl: `http://localhost:${PORT}/${shortCode}` });
                    });
                } else {
                    return res.status(500).json({ error: 'Database error' });
                }
            } else {
                return res.json({ shortUrl: `http://localhost:${PORT}/${shortCode}` });
            }
        });
    });
});

// GET /:shortCode - Handles the actual redirection
app.get('/:shortCode', (req, res) => {
    const { shortCode } = req.params;

    // Find the original URL
    db.get(`SELECT long_url FROM urls WHERE short_code = ?`, [shortCode], (err, row) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        
        if (row) {
            // 301 redirect is better for caching and SEO
            return res.redirect(301, row.long_url);
        } else {
            return res.status(404).json({ error: 'URL not found' });
        }
    });
});

// Boot up the app
app.listen(PORT, () => {
    console.log(`URL Shortener service running on http://localhost:${PORT}`);
});