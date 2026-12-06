import { motion } from "motion/react";
import { useState } from "react";
import type { Pending } from "../types";

export function ApprovalDialog({ pending, onDecide }: { pending: Pending; onDecide: (d: "approved" | "declined") => void }) {
  return (
    <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.div role="dialog" aria-modal="true" aria-label="Approval needed" className="dialog" initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 22 }}>
        <h3>Approval needed</h3>
        <p>{pending.message}</p>
        <button onClick={() => onDecide("approved")}>Approve</button>
        <button onClick={() => onDecide("declined")}>Decline</button>
      </motion.div>
    </motion.div>
  );
}

export function QuestionBox({ pending, onAnswer }: { pending: Pending; onAnswer: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onAnswer(text.trim()); }}>
      <label>{pending.text}<input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} /></label>
      <button type="submit">Answer</button>
    </form>
  );
}
