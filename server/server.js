//file is the entry point of my Express backend. It connects MongoDB, configures middleware,
//  initializes the chatbot vector store, registers API routes for users, owners, bookings
//  and the chatbot, and starts the server.
import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');



import express from "express";
import "dotenv/config";
import cors from "cors";
import connectDB from "./configs/db.js";
import userRouter from "./routes/userRoutes.js";
import ownerRouter from "./routes/ownerRoutes.js";
import bookingRouter from "./routes/bookingRoutes.js";
import chatbotRouter from "./routes/chatbot.js";


// Initialize Express App
const app = express()

// Connect Database
await connectDB()



// Middleware
app.use(cors());
app.use(express.json());

app.get('/', (req, res)=> res.send("Server is running"))
app.use('/api/user', userRouter)
app.use('/api/owner', ownerRouter)
app.use('/api/bookings', bookingRouter)
app.use('/api/chatbot', chatbotRouter)

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=> console.log(`Server running on port ${PORT}`))