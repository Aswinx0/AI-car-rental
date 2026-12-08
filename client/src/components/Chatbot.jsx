//Chat window: sends the user's question to the backend, shows the AI answer,
//and shows a Confirm/Cancel card when the agent wants approval to book a car.
import React, { useState, useRef, useEffect } from "react";
import { useAppContext } from "../context/AppContext";
import toast from "react-hot-toast";

const Chatbot = () => {
  const { axios, currency } = useAppContext();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(null); // booking waiting for approval
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: 'Hi! Ask me things like: "I need a car for 5 people under \u20B92000/day"',
    },
  ]);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending, open]);

  // If the page was reloaded while a booking was waiting, restore the card.
  // Needs the optional GET /api/chatbot/pending route; ignored if it doesn't exist.
  useEffect(() => {
    if (!open) return;
    const restore = async () => {
      try {
        const { data } = await axios.get("/api/chatbot/pending");
        if (data.success && data.booking) setPending(data.booking);
      } catch (error) {
        // route missing or not logged in: nothing to restore
      }
    };
    restore();
  }, [open]);

  const addMessage = (role, text) =>
    setMessages((prev) => [...prev, { role, text }]);

  const sendMessage = async (e) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading || pending) return;

    setInput("");
    addMessage("user", question);
    setLoading(true);

    try {
      const { data } = await axios.post("/api/chatbot/ask", { question });

      if (data.success && data.type === "confirm_booking") {
        setPending(data.booking);
        addMessage("assistant", "Please review this booking and confirm or cancel it below.");
      } else if (data.success) {
        addMessage("assistant", data.answer);
      } else {
        toast.error(data.message || "Something went wrong");
        addMessage("assistant", data.message || "Sorry, I couldn't process that request.");
      }
    } catch (error) {
      toast.error(error.message);
      addMessage("assistant", "Sorry, the chatbot is unavailable right now.");
    } finally {
      setLoading(false);
    }
  };

  const answerBooking = async (approved) => {
    if (loading || !pending) return;
    setLoading(true);

    try {
      const { data } = await axios.post("/api/chatbot/confirm", { approved });

      if (data.success) {
        setPending(null);
        addMessage("assistant", data.answer);
      } else {
        toast.error(data.message || "Something went wrong");
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-6 z-50 w-[min(100vw-3rem,380px)] h-[480px] bg-white border border-borderColor rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          <div className="bg-primary text-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="font-semibold">Car Rental Assistant</p>
              <p className="text-xs text-white/80">Powered by AI + your fleet data</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-white/90 hover:text-white text-xl leading-none"
              aria-label="Close chat"
            >
              {"\u00D7"}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-light">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "ml-auto bg-primary text-white rounded-br-md"
                    : "mr-auto bg-white border border-borderColor text-gray-700 rounded-bl-md"
                }`}
              >
                {msg.text}
              </div>
            ))}

            {pending && (
              <div className="mr-auto w-[85%] bg-white border border-primary rounded-2xl p-3 text-sm text-gray-700">
                <p className="font-semibold mb-2">Confirm your booking</p>
                <p>{pending.car}</p>
                <p className="text-gray-500">
                  {pending.pickupDate} to {pending.returnDate} ({pending.days}{" "}
                  {pending.days === 1 ? "day" : "days"})
                </p>
                <p className="font-semibold mt-1">
                  Total: {currency || "\u20B9"}
                  {pending.totalPrice}
                </p>
                <div className="flex gap-2 mt-3">
                  <button
                    type="button"
                    onClick={() => answerBooking(true)}
                    disabled={loading}
                    className="flex-1 bg-primary hover:bg-primary-dull disabled:opacity-50 text-white py-1.5 rounded-full font-medium"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => answerBooking(false)}
                    disabled={loading}
                    className="flex-1 border border-borderColor hover:bg-gray-50 disabled:opacity-50 py-1.5 rounded-full font-medium"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {loading && (
              <div className="mr-auto bg-white border border-borderColor text-gray-500 px-3 py-2 rounded-2xl rounded-bl-md text-sm">
                Thinking...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={sendMessage} className="p-3 border-t border-borderColor bg-white flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={pending ? "Confirm or cancel the booking above" : "Ask about cars..."}
              className="flex-1 border border-borderColor rounded-full px-4 py-2 text-sm outline-none focus:border-primary"
              disabled={loading || pending !== null}
            />
            <button
              type="submit"
              disabled={loading || pending !== null || !input.trim()}
              className="bg-primary hover:bg-primary-dull disabled:opacity-50 text-white px-4 py-2 rounded-full text-sm font-medium"
            >
              Send
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="fixed bottom-6 right-6 z-50 bg-primary hover:bg-primary-dull text-white w-14 h-14 rounded-full shadow-lg text-2xl flex items-center justify-center"
        aria-label="Open chat assistant"
      >
        {open ? "\u00D7" : "\u{1F4AC}"}
      </button>
    </>
  );
};

export default Chatbot;