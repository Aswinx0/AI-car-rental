import Booking from "../models/Booking.js";
import Car from "../models/Car.js";

export const isCarAvailable = async (carId, pickupDate, returnDate) => {
  const clash = await Booking.exists({
    car: carId,
    status: { $ne: "cancelled" },
    pickupDate: { $lte: returnDate },
    returnDate: { $gte: pickupDate },
  });
  return !clash;
};

// Validates and prices a booking. Writes nothing.
export const quoteBooking = async ({ carId, pickupDate, returnDate }) => {
  const picked = new Date(pickupDate);
  const returned = new Date(returnDate);
  if (isNaN(picked) || isNaN(returned)) throw new Error("Invalid dates. Use YYYY-MM-DD.");

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (picked < today) throw new Error("Pickup date cannot be in the past.");
  if (returned < picked) throw new Error("Return date cannot be before pickup date.");

  const car = await Car.findById(carId);
  if (!car || !car.isAvaliable) throw new Error("Car not found or not available.");
  if (!(await isCarAvailable(carId, picked, returned))) {
    throw new Error("Car is already booked for those dates.");
  }

  const days = Math.max(1, Math.ceil((returned - picked) / 86400000));
  return {
    carId,
    carName: `${car.brand} ${car.model}`,
    owner: car.owner,
    pickupDate, returnDate, picked, returned,
    days,
    totalPrice: car.pricePerDay * days,
  };
};

// Re-validates, then writes.
export const bookCar = async ({ userId, carId, pickupDate, returnDate }) => {
  const q = await quoteBooking({ carId, pickupDate, returnDate });
  const booking = await Booking.create({
    car: carId, owner: q.owner, user: userId,
    pickupDate: q.picked, returnDate: q.returned, price: q.totalPrice,
  });
  return {
    bookingId: booking._id, car: q.carName,
    pickupDate, returnDate, days: q.days,
    totalPrice: q.totalPrice, status: booking.status,
  };
};