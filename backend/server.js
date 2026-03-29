// /backend/server.js
require('dotenv').config();
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const cors = require('cors');

// Import the Orchestrator service
const { deploySwarm } = require('./services/orchestrator');

const app = express();
const PORT = process.env.PORT || 3000;

// 1. Standard Middleware
app.use(express.json()); // Parses incoming JSON payloads
app.use(cookieParser()); // Allows us to read the secure httpOnly cookies

// 2. CORS setup (Allows your Vite React app on port 5173 to securely talk to this API)
app.use(cors({ 
    origin: 'http://localhost:5173', 
    credentials: true // Crucial: Allows cookies to be sent across origins
}));

// 3. Rate Limiting Middleware (Protects against brute force)
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 50, // Limit each IP to 50 requests per window
    message: { error: "Too many requests, please try again after 15 minutes." }
});
app.use('/api/', apiLimiter); 

// ==========================================
// ROUTES
// ==========================================

// 4. Login Route (Issues the secure cookie)
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;

    // Hardcoded for hackathon speed 
    if (username === 'admin' && password === 'claim123') {
        
        // Sign the JWT
        const token = jwt.sign({ user: username }, process.env.JWT_SECRET, { expiresIn: '2h' });
        
        // Set the JWT in a secure, httpOnly cookie
        res.cookie('auth_token', token, {
            httpOnly: true,
            secure: false, // Set to false while testing on localhost (HTTP)
            sameSite: 'lax', // Relaxed so Thunder Client can pass it between tabs
            maxAge: 2 * 60 * 60 * 1000 
        });

        return res.json({ message: "Authentication successful. Secure cookie set." });
    }
    
    res.status(401).json({ error: "Invalid credentials" });
});

// 5. Authentication Middleware (The Bouncer)
const requireAuth = (req, res, next) => {
    const token = req.cookies.auth_token;
    
    if (!token) {
        return res.status(401).json({ error: "Unauthorized: No token provided" });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded; 
        next(); 
    } catch (err) {
        res.status(403).json({ error: "Forbidden: Invalid or expired token" });
    }
};

// 6. Protected Route: Deploy the Swarm
app.get('/api/swarm/deploy', requireAuth, async (req, res) => {
    // Immediately respond to the client so the request doesn't hang
    res.json({ message: "Swarm deployed! Check your Node.js terminal for real-time logs." });
    
    // Trigger the swarm in the background using the user's name from the JWT
    const userProfile = { name: req.user.user };
    await deploySwarm(userProfile);
});

// Start Server
app.listen(PORT, () => {
    console.log(`🛡️  Secure API Gateway running on http://localhost:${PORT}`);
});

app.get('/api/investigate/stream', async (req, res) => {
    // 1. Set headers to keep the connection open for streaming
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders(); 

    // 2. Define the function that will push data to the frontend
    const onAgentComplete = (agentResult) => {
        res.write(`data: ${JSON.stringify(agentResult)}\n\n`);
    };

    try {
        // We will pass a dummy user session for now, just like before
        const userSession = { name: 'admin' };
        
        // 3. Run the orchestrator, passing our streaming function into it
        await deploySwarm(userSession, onAgentComplete);
        
        // 4. Tell the frontend we are completely done, then close the connection
        res.write(`data: {"status": "DONE"}\n\n`);
        res.end();
    } catch (error) {
        console.error("Stream Error:", error);
        res.write(`data: {"error": "${error.message}"}\n\n`);
        res.end();
    }
});