"use client";

import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("VerbiScope UI error:", error.message);
  }, [error]);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 24,
        background: "#f8fafc",
      }}
    >
      <section
        className="panel"
        style={{ maxWidth: 460, width: "100%", padding: 28, textAlign: "center" }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: "#fef2f2",
            color: "#dc2626",
            display: "grid",
            placeItems: "center",
            margin: "0 auto 14px",
          }}
        >
          <TriangleAlert size={20} />
        </div>
        <h1 style={{ fontSize: 18, margin: "0 0 8px", color: "#0f172a" }}>
          Something went wrong in the workspace
        </h1>
        <p style={{ fontSize: 13, color: "#64748b", margin: "0 0 20px", lineHeight: 1.55 }}>
          An unexpected interface exception occurred. Your evaluation runs and
          project settings remain safely persisted on the server.
        </p>
        <button className="button button-primary" onClick={reset}>
          <RotateCcw size={15} /> Reload workspace
        </button>
      </section>
    </main>
  );
}
