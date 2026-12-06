//booking routes file. It handles everything related to car bookings.
import express from "express";
import { changeBookingStatus, checkAvailabilityOfCar, createBooking, getOwnerBookings, getUserBookings } from "../controllers/bookingController.js";
import { ownerOnly, protect, userOnly } from "../middleware/auth.js";

const bookingRouter = express.Router();

bookingRouter.post('/check-availability', checkAvailabilityOfCar)
bookingRouter.post('/create', protect, userOnly, createBooking)
bookingRouter.get('/user', protect, getUserBookings)
bookingRouter.get('/owner', protect, ownerOnly, getOwnerBookings)
bookingRouter.post('/change-status', protect, ownerOnly, changeBookingStatus)

export default bookingRouter;