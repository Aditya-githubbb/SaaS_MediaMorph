"use client";

import { SignIn } from "@clerk/nextjs";

export default function Page() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-base-200 relative overflow-hidden">

      {/* Background glow (matching landing page) */}
      <div className="absolute w-72 h-72 bg-primary opacity-20 blur-3xl rounded-full top-10 left-10 animate-pulse"></div>
      <div className="absolute w-72 h-72 bg-secondary opacity-20 blur-3xl rounded-full bottom-10 right-10 animate-pulse"></div>

      {/* Card Wrapper */}
      <div className="card bg-base-100 shadow-2xl p-6">
        <SignIn
          appearance={{
            elements: {
              card: "shadow-none bg-transparent",
              headerTitle: "text-primary text-2xl font-bold",
              headerSubtitle: "text-base-content opacity-70",
              socialButtonsBlockButton: "btn btn-outline w-full",
              formButtonPrimary: "btn btn-primary w-full",
              footerActionLink: "text-primary",
            },
          }}
        />
      </div>
    </main>
  );
}