//chat 
import path from "path";
import { fileURLToPath } from "url";
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { MemorySaver } from "@langchain/langgraph";
import { ChatGroq } from "@langchain/groq";
import { FaissStore } from "@langchain/community/vectorstores/faiss";
import { CohereEmbeddings } from "@langchain/cohere";
import Car from "./models/Car.js";
import { bookCar, isCarAvailable } from "./services/bookingService.js";
import { CohereRerank } from "@langchain/cohere";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOCS_STORE_PATH = path.join(__dirname, "vectorstore-docs");

let docStore;
async function getDocStore() {
  docStore ??= await FaissStore.load(
    DOCS_STORE_PATH,
    new CohereEmbeddings({ apiKey: process.env.COHERE_API_KEY, model: "embed-english-v3.0" })
  );
  return docStore;
}
const reranker = new CohereRerank({
  apiKey: process.env.COHERE_API_KEY,
  model: "rerank-v3.5",
  topN: 4,
});

export const searchCars = tool(
  async ({ location, maxPrice, minSeats, pickupDate, returnDate }) => {
    const q = { isAvaliable: true };
    if (location) q.location = new RegExp(location, "i");
    if (maxPrice) q.pricePerDay = { $lte: maxPrice };
    if (minSeats) q.seating_capacity = { $gte: minSeats };

    let cars = await Car.find(q).limit(10).lean();

    if (pickupDate && returnDate) {
      const flags = await Promise.all(
        cars.map((c) => isCarAvailable(c._id, new Date(pickupDate), new Date(returnDate)))
      );
      cars = cars.filter((_, i) => flags[i]);
    }

    return JSON.stringify(
      cars.slice(0, 5).map((c) => ({
        id: c._id,
        name: `${c.brand} ${c.model}`,
        pricePerDay: c.pricePerDay,
        seats: c.seating_capacity,
        location: c.location,
      }))
    );
  },
  {
    name: "search_cars",
    description:
      "Search rental cars by location, max price per day (INR), minimum seats, and optionally dates (YYYY-MM-DD) to only return cars free on those dates.",
      schema: z.object({
      location: z.string().nullish(),
      maxPrice: z.number().nullish(),
      minSeats: z.number().nullish(),
      pickupDate: z.string().nullish(),
      returnDate: z.string().nullish(),
    }),
  }
);

export const searchCompanyDocs = tool(//reranker
async ({ query }) => {
  // Stage 1: wide net from FAISS
  const candidates = await (await getDocStore()).similaritySearch(query, 15);

  // Stage 2: rerank, with a fallback if the call fails
  let best = candidates.slice(0, 4);
  try {
    const ranked = await reranker.rerank(candidates.map((d) => d.pageContent), query);
    best = ranked.map((r) => candidates[r.index]);
  } catch (e) {
    console.error("Rerank failed, using FAISS order:", e.message);
  }

  return best.map((d) => d.pageContent).join("\n---\n");
},
  {
    name: "search_company_docs",
    description:
      "Answer questions about the company: policies, cancellation, insurance, about us, contact.",
    schema: z.object({ query: z.string() }),
  }
);

const createBooking = tool(
  async ({ carId, pickupDate, returnDate }, config) => {
    try {
      const userId = config?.configurable?.userId; // from the verified JWT, never from the LLM
      if (!userId) return JSON.stringify({ success: false, error: "User not logged in." });
      const result = await bookCar({ userId, carId, pickupDate, returnDate });
      return JSON.stringify({ success: true, ...result });
    } catch (e) {
      return JSON.stringify({ success: false, error: e.message });
    }
  },
  {
    name: "create_booking",
    description:
      "Book a car for the logged-in user. ONLY call after the user has explicitly confirmed the car, dates and total price. Dates are YYYY-MM-DD.",
    schema: z.object({
      carId: z.string(),
      pickupDate: z.string(),
      returnDate: z.string(),
    }),
  }
);

const llm = new ChatGroq({
  model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  temperature: 0,
  apiKey: process.env.GROQ_API_KEY,
});

export const agent = createReactAgent({
  llm,
  tools: [searchCars, searchCompanyDocs, createBooking],
  checkpointSaver: new MemorySaver(),
  prompt: (state) => [
    {
      role: "system",
      content: `You are a car rental assistant. Today is ${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}.
Always use tools; never invent cars, prices or policies.
When the user wants to book: find the car, then summarize car name, dates, number of days and total price, and ask "Shall I confirm this booking?". Call create_booking only after they say yes.
After booking, tell them the booking is pending until the owner confirms. Prices are in INR.
If a tool returns an error, explain it simply and suggest an alternative.`,
    },
    ...state.messages,
  ],
});