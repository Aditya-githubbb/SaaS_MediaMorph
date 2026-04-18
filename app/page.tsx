"use client";

import { useRouter } from "next/navigation";

export default function LandingPage() {
  const router = useRouter();

  return (
    <main className="min-h-screen bg-base-200">

      {/* Navbar */}
      <div className="navbar bg-base-100 shadow-sm px-6">
        <div className="flex-1">
          <span className="text-xl font-bold text-primary">
            MediaMorph
          </span>
        </div>
        <div>
          <button
            className="btn btn-ghost"
            onClick={() => router.push("/sign-in")}
          >
            Login
          </button>
        </div>
      </div>

      {/* Hero Section */}
      <section className="hero min-h-[85vh] px-6">
        <div className="hero-content flex-col lg:flex-row gap-12">

          {/* Left Content */}
          <div className="max-w-xl">
            <h1 className="text-5xl font-bold leading-tight">
              Compress videos <br />
              & resize images <br />
              <span className="text-primary">
                without losing quality
              </span>
            </h1>

            <p className="py-6 text-base-content/70">
              Fast, simple and powerful media optimization tool.
              Upload, compress and download in seconds.
            </p>

            <div className="flex gap-4">
              <button
                className="btn btn-primary"
                onClick={() => router.push("/home")}
              >
                Get Started
              </button>

              <button
                className="btn btn-outline"
                onClick={() => router.push("/sign-up")}
              >
                Create Account
              </button>
            </div>
          </div>

          {/* Right Side - REAL PREVIEW IMAGE */}
          <div className="w-full max-w-xl">
            <img
              src="/preview.png"   // 👈 put your screenshot in /public
              alt="App Preview"
              className="rounded-2xl shadow-2xl border border-base-300 hover:scale-105 transition duration-300"
            />
          </div>

        </div>
      </section>

      {/* Footer */}
      <footer className="text-center pb-6 text-sm text-base-content/60">
        Made with ❤️ by <span className="font-semibold">Aditya Verma</span>
      </footer>

    </main>
  );
}