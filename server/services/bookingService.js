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

export const bookCar = async ({ userId, carId, pickupDate, returnDate }) => {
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
  const price = car.pricePerDay * days;

  const booking = await Booking.create({
    car: carId,
    owner: car.owner,
    user: userId,
    pickupDate: picked,
    returnDate: returned,
    price,
  });

  return {
    bookingId: booking._id,
    car: `${car.brand} ${car.model}`,
    pickupDate,
    returnDate,
    days,
    totalPrice: price,
    status: booking.status,
  };
};