"use client";

import Image from "next/image";
import Link from "next/link";
import { Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const slides = [
  {
    tag: "MEGA SALE",
    title: "Up to 60% off on Electronics",
    subtitle: "Latest gadgets at unbeatable prices — while stocks last",
    cta: "Shop Electronics",
    href: "/products?category=electronics",
    gradient: "from-brand-600 via-brand-500 to-amber-400",
    image: "https://picsum.photos/seed/shoppk-hero-electronics/800/500",
  },
  {
    tag: "NEW SEASON",
    title: "Fresh Fashion, Fresh Prices",
    subtitle: "Trendy apparel for men & women with cash on delivery",
    cta: "Shop Fashion",
    href: "/products",
    gradient: "from-indigo-600 via-purple-500 to-fuchsia-400",
    image: "https://picsum.photos/seed/shoppk-hero-fashion/800/500",
  },
  {
    tag: "HOME & LIVING",
    title: "Make Your Home Amazing",
    subtitle: "Home appliances and decor with free delivery over Rs 3,000",
    cta: "Shop Home",
    href: "/products?category=home-kitchen",
    gradient: "from-emerald-600 via-teal-500 to-lime-400",
    image: "https://picsum.photos/seed/shoppk-hero-home/800/500",
  },
];

export function HeroBanner() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % slides.length), 6000);
    return () => clearInterval(t);
  }, []);

  const slide = slides[index];

  return (
    <section className="container-page mt-4">
      <div className={cn("relative grid overflow-hidden rounded-2xl bg-gradient-to-br md:grid-cols-2", slide.gradient)}>
        <div className="flex flex-col justify-center gap-3 p-8 md:p-14">
          <span className="w-fit rounded-full bg-black/20 px-3 py-1 text-xs font-bold tracking-widest text-white">
            {slide.tag}
          </span>
          <h1 className="text-3xl font-extrabold text-white md:text-5xl">{slide.title}</h1>
          <p className="max-w-md text-sm text-white/90 md:text-base">{slide.subtitle}</p>
          <Link
            href={slide.href}
            className="mt-2 w-fit rounded-full bg-white px-6 py-2.5 text-sm font-bold text-zinc-900 shadow-lg transition-transform hover:scale-105"
          >
            {slide.cta}
          </Link>
        </div>
        <div className="relative min-h-48 hidden md:block">
          <Image src={slide.image} alt={slide.title} fill sizes="50vw" className="object-cover" priority={index === 0} />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-2">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => setIndex(i)}
            aria-label={`Slide ${i + 1}`}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === index ? "w-7 bg-brand-600" : "w-1.5 bg-zinc-300 hover:bg-zinc-400 dark:bg-zinc-600 dark:hover:bg-zinc-500"
            )}
          />
        ))}
      </div>
    </section>
  );
}

export function FlashCountdown({ endsAt }: { endsAt: number }) {
  // null until mounted: Date.now() differs between server and client, so the
  // live value is computed client-side only (no hydration mismatch, no bogus
  // epoch-sized SSR numbers).
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setRemaining(endsAt - Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);

  if (remaining === null || remaining <= 0) return null;

  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);

  const box = (v: number, label: string) => (
    <span className="flex flex-col items-center">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-sm font-bold text-white">
        {String(v).padStart(2, "0")}
      </span>
      <span className="mt-0.5 text-[9px] uppercase text-white/70">{label}</span>
    </span>
  );

  return (
    <div className="flex items-center gap-3 text-brand-50">
      <span className="flex items-center gap-1 text-sm font-semibold">
        <Zap className="h-4 w-4" />
        Ends in
      </span>
      <div className="flex gap-1.5">
        {box(hours, "hrs")}
        {box(minutes, "min")}
        {box(seconds, "sec")}
      </div>
    </div>
  );
}
