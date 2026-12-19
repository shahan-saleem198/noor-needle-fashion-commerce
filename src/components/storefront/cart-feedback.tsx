"use client";

import { useEffect, useState } from "react";

const CART_FEEDBACK_EVENT = "shahcart:cart-feedback";

export function announceCartFeedback(message: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CART_FEEDBACK_EVENT, { detail: message }));
}

export function CartFeedback() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    function handleFeedback(event: Event) {
      if (event instanceof CustomEvent && typeof event.detail === "string") {
        setMessage(event.detail);
      }
    }

    window.addEventListener(CART_FEEDBACK_EVENT, handleFeedback);
    return () => window.removeEventListener(CART_FEEDBACK_EVENT, handleFeedback);
  }, []);

  return (
    <p
      className={`mt-4 text-sm ${message ? "text-emerald-800" : "sr-only"}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {message}
    </p>
  );
}
