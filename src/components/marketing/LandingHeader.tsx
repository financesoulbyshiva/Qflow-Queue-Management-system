"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";

export function LandingHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <BrandLogo href="/" />

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-7">
          <a
            href="#product"
            className="font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
          >
            Product
          </a>
          <a
            href="#features"
            className="font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
          >
            How It Works
          </a>
          <a
            href="#use-cases"
            className="font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
          >
            Use Cases
          </a>
        </nav>

        <div className="hidden sm:flex items-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center justify-center min-h-10 px-4 py-2 rounded font-label text-label-md text-on-surface hover:bg-surface-container-low transition-colors duration-state-change whitespace-nowrap"
          >
            Login
          </Link>
          <Link
            href="/login?mode=signup"
            className="inline-flex items-center justify-center min-h-10 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-colors duration-state-change whitespace-nowrap"
          >
            Get Started
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-outline-variant text-on-surface"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="lg:hidden border-t border-outline-variant bg-surface-container-lowest px-4 py-4 flex flex-col gap-3">
          <a
            href="#product"
            onClick={() => setMobileOpen(false)}
            className="font-body text-body-md text-on-surface py-1.5"
          >
            Product
          </a>
          <a
            href="#features"
            onClick={() => setMobileOpen(false)}
            className="font-body text-body-md text-on-surface py-1.5"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            onClick={() => setMobileOpen(false)}
            className="font-body text-body-md text-on-surface py-1.5"
          >
            How It Works
          </a>
          <a
            href="#use-cases"
            onClick={() => setMobileOpen(false)}
            className="font-body text-body-md text-on-surface py-1.5"
          >
            Use Cases
          </a>
          <div className="flex items-center gap-3 pt-2 border-t border-outline-variant">
            <Link
              href="/login"
              className="flex-1 text-center min-h-10 px-4 py-2 rounded border border-outline-variant font-label text-label-md text-on-surface"
            >
              Login
            </Link>
            <Link
              href="/login?mode=signup"
              className="flex-1 text-center min-h-10 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md"
            >
              Get Started
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
