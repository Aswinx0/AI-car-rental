//chatbot routes file. It connects the chatbot API URLs to the actual AI functions in chatbot.js
import express from "express";
import { Command } from "@langchain/langgraph";
import { graph } from "../graph.js";
import { protect } from "../middleware/auth.js";
import rateLimit from "express-rate-limit"; //rate limit package

//rate limiter
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,                       // 1 minute window
  limit: 10,                                 // 10 messages per user per window
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => req.user._id.toString(),   // count per user, not per IP
  handler: (req, res) =>
    res.status(429).json({
      success: false,
      message: "Too many messages. Please wait a minute and try again.",
    }),
});


const chatbotRouter = express.Router();
const cfg = (userId) => ({ configurable: { thread_id: userId, userId } });
//Reply function
const reply = async (res, result, userId) => {
  let pending = result.__interrupt__?.[0]?.value;
  if (!pending) {
    const snap = await graph.getState(cfg(userId));
    pending = snap.tasks?.[0]?.interrupts?.[0]?.value;
  }
  if (pending) return res.json({ success: true, type: "confirm_booking", booking: pending });
  res.json({ success: true, type: "message", answer: result.messages.at(-1).content });
};

chatbotRouter.post("/ask", protect, chatLimiter, async (req, res) => {
  try {
    const { question } = req.body;
    if (!question?.trim()) return res.json({ success: false, message: "Question is required" });
    const userId = req.user._id.toString();

    // A paused booking must be confirmed or cancelled first
    const snap = await graph.getState(cfg(userId));
    if (snap.next?.length) {
      return res.json({ success: false, message: "Please confirm or cancel the pending booking first." });
    }

    await reply(res, await graph.invoke({ messages: [{ role: "user", content: question }] }, cfg(userId)), userId);
  } catch (error) {
    console.error("Graph error:", error);
    res.json({ success: false, message: "Something went wrong. Please try again." });
  }
});

chatbotRouter.post("/confirm", protect, async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const approved = req.body.approved === true;
    await reply(res, await graph.invoke(new Command({ resume: approved }), cfg(userId)), userId);
  } catch (error) {
    console.error("Confirm error:", error);
    res.json({ success: false, message: "Something went wrong. Please try again." });
  }
});

chatbotRouter.get("/pending", protect, async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const snap = await graph.getState(cfg(userId));
    const pending = snap.tasks?.[0]?.interrupts?.[0]?.value;
    res.json({ success: true, booking: pending ?? null });
  } catch (error) {
    res.json({ success: false, booking: null });
  }
});

export default chatbotRouter;