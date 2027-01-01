//implements your AI agent using LangGraph. It connects the LLM, car search 
// tools, company-document search, booking services, and human confirmation 
// into one workflow.
import { StateGraph, MessagesAnnotation, START, END, MemorySaver, interrupt } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { ToolMessage, SystemMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { searchCars, searchCompanyDocs } from "./agent.js";
import { quoteBooking, bookCar } from "./services/bookingService.js";

// The LLM can only REQUEST a booking. This function never runs:
// the "confirm" node intercepts the call.
const requestBooking = tool(async () => "handled by confirm node", {
  name: "request_booking",
  description: "Request a booking once the user has chosen a car and dates (YYYY-MM-DD). The system will ask the user to confirm. Call it on its own, not with other tools.",
  schema: z.object({ carId: z.string(), pickupDate: z.string(), returnDate: z.string() }),
});

const llm = new ChatGroq({
  model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  temperature: 0,
  apiKey: process.env.GROQ_API_KEY,
});
const modelWithTools = llm.bindTools([searchCars, searchCompanyDocs, requestBooking]);

const systemPrompt = () => `You are a car rental assistant. Today is ${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}.
Always use tools; never invent cars, prices or policies. Prices are in INR.
The chat window displays plain text, so use short sentences or simple bullets. Never use Markdown tables, pipe characters, or table separator rows.
Car IDs from tools are internal and must never be shown to the user. Refer to cars by brand and model. When listing cars, include the daily price, seats, and location.
When the user has chosen a car and dates, call request_booking. The system will show them a confirmation card.
Never say a booking is made unless a tool result says it was. If a tool returns an error, explain it simply and suggest an alternative.
After a successful booking, state the booking ID, dates and total price and say it is pending owner approval. Do not ask the user to confirm again.`;

// NODE 1: the LLM decides what to do
async function agentNode(state) {
  const response = await modelWithTools.invoke([new SystemMessage(systemPrompt()), ...state.messages]);
  return { messages: [response] };
}

// ROUTER: which node runs next?
function route(state) {
  const calls = state.messages.at(-1).tool_calls ?? [];
  if (!calls.length) return END;
  if (calls.some((c) => c.name === "request_booking")) return "confirm";
  return "tools";
}

// NODE 3: the human-in-the-loop gate
async function confirmNode(state, config) {
  const userId = config?.configurable?.userId;
  const out = [];

  for (const call of state.messages.at(-1).tool_calls) {
    if (call.name !== "request_booking") {
      out.push(new ToolMessage({ tool_call_id: call.id, content: "Skipped. Request a booking on its own." }));
      continue;
    }

    let quote;
    try {
      quote = await quoteBooking(call.args); // read-only, safe if this node re-runs
    } catch (e) {
      out.push(new ToolMessage({ tool_call_id: call.id, content: JSON.stringify({ success: false, error: e.message }) }));
      continue;
    }

    // Graph PAUSES here. The user's answer comes back as `approved`.
    const approved = interrupt({
      type: "confirm_booking",
      car: quote.carName, pickupDate: quote.pickupDate, returnDate: quote.returnDate,
      days: quote.days, totalPrice: quote.totalPrice,
    });

    let content;
    if (approved === true && userId) {
      try {
        content = JSON.stringify({ success: true, ...(await bookCar({ userId, carId: call.args.carId, pickupDate: call.args.pickupDate, returnDate: call.args.returnDate })) });
      } catch (e) {
        content = JSON.stringify({ success: false, error: e.message });
      }
    } else {
      content = JSON.stringify({ success: false, error: "User declined the booking." });
    }
    out.push(new ToolMessage({ tool_call_id: call.id, content }));
  }
  return { messages: out };
}

export const graph = new StateGraph(MessagesAnnotation)
  .addNode("agent", agentNode)
  .addNode("tools", new ToolNode([searchCars, searchCompanyDocs]))
  .addNode("confirm", confirmNode)
  .addEdge(START, "agent")
  .addConditionalEdges("agent", route, ["tools", "confirm", END])
  .addEdge("tools", "agent")
  .addEdge("confirm", "agent")
  .compile({ checkpointer: new MemorySaver() });