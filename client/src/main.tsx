import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClerkProvider } from "@clerk/react";
import App from "./App.tsx";
import "./index.css";

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const isKeyConfigured =
  typeof publishableKey === "string" &&
  publishableKey.startsWith("pk_") &&
  !publishableKey.includes("your_publishable_key");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isKeyConfigured ? (
      <ClerkProvider publishableKey={publishableKey}>
        <App />
      </ClerkProvider>
    ) : (
      <main className="auth-landing">
        <div className="auth-card">
          <h1>Setup Required</h1>
          <p>
            Add your Clerk publishable key to <code>client/.env</code> as{" "}
            <code>VITE_CLERK_PUBLISHABLE_KEY=pk_test_...</code> and restart the
            Vite dev server.
          </p>
        </div>
      </main>
    )}
  </StrictMode>
);
