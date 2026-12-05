//chatbot routes file. It connects the chatbot API URLs to the actual AI functions in chatbot.js

import express from "express";
import { agent } from "../agent.js";
import { protect } from "../middleware/auth.js";

const chatbotRouter = express.Router();

chatbotRouter.post("/ask", protect, async (req, res) => {
  try {
    const { question } = req.body;
    if (!question?.trim()) {
      return res.json({ success: false, message: "Question is required" });
    }

    const userId = req.user._id.toString();

    const result = await agent.invoke(
      { messages: [{ role: "user", content: question }] },
      { configurable: { thread_id: userId, userId } }
    );

    res.json({ success: true, answer: result.messages.at(-1).content });
  } catch (error) {
    console.error("Agent error:", error);
    res.json({ success: false, message: "Something went wrong. Please try again." });
  }
});

export default chatbotRouter;