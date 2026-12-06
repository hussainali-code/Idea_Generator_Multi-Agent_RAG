import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { hasToken, setToken } from "./api";
import { AgentField } from "./components/AgentField";
import { AuthForm, ProfileForm, StartRun } from "./components/Forms";
import { History } from "./components/History";
import { RunView } from "./components/RunView";

type Tab = "start" | "profile" | "history" | "run";

const page = {
  initial: { opacity: 0, y: 18, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } },
  exit: { opacity: 0, y: -10, filter: "blur(4px)", transition: { duration: 0.2 } },
};

export function App() {
  const [signedIn, setSignedIn] = useState(hasToken());
  const [tab, setTab] = useState<Tab>("start");
  const [runId, setRunId] = useState("");
  const [ideaId, setIdeaId] = useState<string>();
  const openRun = (id: string) => { setRunId(id); setTab("run"); };

  // a soft spotlight that follows the pointer inside each card
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const card = (e.target as HTMLElement | null)?.closest?.(".card") as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const tabs: { id: Tab; label: string; show: boolean; go: () => void }[] = [
    { id: "start", label: "New", show: true, go: () => setTab("start") },
    { id: "profile", label: "Profile", show: true, go: () => setTab("profile") },
    { id: "history", label: "History", show: true, go: () => { setIdeaId(undefined); setTab("history"); } },
    { id: "run", label: "Current run", show: !!runId, go: () => setTab("run") },
  ];

  return (
    <>
      <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
      <div className="grid-bg" aria-hidden="true" />
      <AgentField />
      <main>
        <motion.div className="hero" initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }}
          style={{ textAlign: "center", marginBottom: "1.6rem" }}>
          <span className="eyebrow">MULTI-AGENT · RAG · EVIDENCE-FIRST</span>
          <h1>Idea Generator with Go / No-Go</h1>
          <p className="tag">Agents scout, critique and score your idea against real evidence, then tell you whether to build it.</p>
        </motion.div>

        {!signedIn ? (
          <AnimatePresence mode="wait"><motion.div key="auth" {...page}><AuthForm onLogin={() => setSignedIn(true)} /></motion.div></AnimatePresence>
        ) : (
          <>
            <motion.nav initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 220, damping: 22 }}>
              {tabs.filter((t) => t.show).map((t) => (
                <motion.button key={t.id} whileHover={{ y: -1 }} whileTap={{ scale: 0.95 }} className={tab === t.id ? "active" : ""} onClick={t.go}>
                  {tab === t.id && <motion.span layoutId="pill" className="pill" transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
                  <span>{t.label}</span>
                </motion.button>
              ))}
              <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.95 }} onClick={() => { setToken(""); setSignedIn(false); }}><span>Log out</span></motion.button>
            </motion.nav>
            <AnimatePresence mode="wait">
              <motion.div key={tab} {...page}>
                {tab === "start" && <StartRun onStarted={openRun} />}
                {tab === "profile" && <ProfileForm />}
                {tab === "history" && <History initial={ideaId} />}
                {tab === "run" && <RunView runId={runId} onNewRun={openRun} onOpenIdea={(id) => { setIdeaId(id); setTab("history"); }} />}
              </motion.div>
            </AnimatePresence>
          </>
        )}
        <footer>Decision support, not a prediction of success.</footer>
      </main>
    </>
  );
}
