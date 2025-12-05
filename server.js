const express = require('express');
const fs = require('fs').promises;
const path = require('path');

const app = express();
const PORT = 3000;
const USERS_FILE = path.join(__dirname, 'json', 'users.json');

// Middleware to parse JSON bodies and serve static files
app.use(express.json());
app.use(express.static(__dirname)); // Serve static files like HTML, CSS, images

/**
 * Reads the users.json file and returns the parsed data.
 * @returns {Promise<Object>} A promise that resolves to the users data object.
 */
async function readUsers() {
    try {
        const data = await fs.readFile(USERS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        // If the file doesn't exist or is empty, return a default structure
        if (error.code === 'ENOENT') {
            return { users: {} };
        }
        console.error('Error reading users file:', error);
        throw new Error('Could not read user data.');
    }
}

/**
 * Writes the given data to the users.json file.
 * @param {Object} data - The data object to write to the file.
 * @returns {Promise<void>}
 */
async function writeUsers(data) {
    try {
        await fs.writeFile(USERS_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (error) {
        console.error('Error writing users file:', error);
        throw new Error('Could not save user data.');
    }
}

// --- API Endpoints ---

// Endpoint for user registration
app.post('/api/register', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    try {
        const usersData = await readUsers();
        const emailExists = Object.values(usersData.users).some(user => user.email === email);

        if (emailExists) {
            return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
        }

        const newUserId = 'user' + Date.now();
        usersData.users[newUserId] = {
            email,
            password, // In a real app, you should hash this password!
            following: [] // Add the 'following' array for sellers
        };

        await writeUsers(usersData);

        res.status(201).json({
            success: true,
            message: 'User registered successfully.',
            user: {
                userId: newUserId,
                email: email
            }
        });

    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error during registration.' });
    }
});

// Endpoint for following a seller
app.post('/api/users/:userId/follow', async (req, res) => {
    const { userId } = req.params;
    const { sellerId } = req.body;

    if (!sellerId) {
        return res.status(400).json({ success: false, message: 'Seller ID is required.' });
    }

    try {
        const usersData = await readUsers();

        if (!usersData.users[userId]) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        // Add sellerId to following list if not already there
        if (!usersData.users[userId].following.includes(sellerId)) {
            usersData.users[userId].following.push(sellerId);
        }

        await writeUsers(usersData);

        res.status(200).json({ success: true, message: `Successfully followed seller ${sellerId}.` });

    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error while following seller.' });
    }
});


// Start the server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});