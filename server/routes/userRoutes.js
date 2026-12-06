//user-related API routes and connects each route to its controller.-authentication middleware
import express from "express";
import { getCars, getUserData, loginOwner, loginUser, registerOwner, registerUser } from "../controllers/userController.js";
import { protect } from "../middleware/auth.js";

const userRouter = express.Router();

userRouter.post('/register', registerUser)
userRouter.post('/login', loginUser)
userRouter.post('/owner/register', registerOwner)
userRouter.post('/owner/login', loginOwner)
userRouter.get('/data', protect, getUserData)
userRouter.get('/cars', getCars)

export default userRouter;