import Link from "next/link";
import { ArrowLeft, Globe2 } from "lucide-react";

export default function NotFound() {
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
        style={{ maxWidth: 440, width: "100%", padding: 28, textAlign: "center" }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: "#eef2ff",
            color: "#4f46e5",
            display: "grid",
            placeItems: "center",
            margin: "0 auto 14px",
          }}
        >
          <Globe2 size={20} />
        </div>
        <h1 style={{ fontSize: 20, margin: "0 0 8px", color: "#0f172a" }}>
          Page not found (404)
        </h1>
        <p style={{ fontSize: 13, color: "#64748b", margin: "0 0 20px", lineHeight: 1.55 }}>
          The workspace route you requested does not exist. Return to the
          VerbiScope evaluation overview.
        </p>
        <Link href="/" className="button button-primary">
          <ArrowLeft size={15} /> Back to Overview
        </Link>
      </section>
    </main>
  );
}
