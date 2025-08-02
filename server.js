const express = require('express');
const axios = require('axios');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());



// --- SQLite Setup (Local DB) ---
const db = new sqlite3.Database('./products.db');
db.serialize(() => {
    db.run("CREATE TABLE IF NOT EXISTS prices (id INTEGER PRIMARY KEY, value REAL, currency_code TEXT)");
    db.run("INSERT OR IGNORE INTO prices (id, value, currency_code) VALUES (15, 13.49, 'USD'), (16, 20.99, 'USD')");
});

// --- GET Product by ID ---
app.get('/products/:id', async (req, res) => {
    const id = req.params.id;

    try {
        // 1. Fetch product details from external API
        const productRes = await axios.get(`https://fakestoreapi.com/products/${id}`);
        const product = productRes.data;

        // 2. Fetch price from local DB
        db.get("SELECT value, currency_code FROM prices WHERE id=?", [id], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });

            if (!row) return res.status(404).json({ error: "Price not found" });

            // 3. Combine both into single response
            const response = {
                id: product.id,
                title: product.title,
                current_price: {
                    value: row.value,
                    currency_code: row.currency_code
                }
            };
            res.json(response);
        });
    } catch (error) {
        res.status(500).json({ error: "Product not found or API error" });
    }
});

// --- PUT Update Product Price ---
app.put('/products/:id', (req, res) => {
    const id = req.params.id;
    const { current_price } = req.body;

    if (!current_price || !current_price.value || !current_price.currency_code) {
        return res.status(400).json({ error: "Invalid price format" });
    }

    db.run(
        "INSERT INTO prices (id, value, currency_code) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET value=?, currency_code=?",
        [id, current_price.value, current_price.currency_code, current_price.value, current_price.currency_code],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: "Price updated successfully" });
        }
    );
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
