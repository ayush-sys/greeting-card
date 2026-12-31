"use client";
import { useEffect, useRef, useState } from "react";
import { Heart, MailOpen } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import type { CardData } from "./config";
import CardControls from "./CardControls";
import Story from "./Story";

function Sky() {
  return (
    <div className="sky" aria-hidden>
      {[
        [28, 16],
        [75, 16],
        [8, 57],
        [81, 52],
        [36, 83],
        [73, 71],
        [88, 32],
        [9, 72],
        [65, 8],
        [49, 39],
        [68, 61],
        [45, 66],
        [80, 81],
        [10, 79],
      ].map(([left, top], i) => (
        <span
          key={i}
          style={{
            left: left + "%",
            top: top + "%",
            animationDelay: -i * 0.74 + "s",
            fontSize: 15 + (i % 4) * 5,
          }}
        >
          {i % 4 === 2 ? (
            <Heart size={19} fill="currentColor" strokeWidth={0} />
          ) : (
            "✦"
          )}
        </span>
      ))}
    </div>
  );
}
export default function Card({ data }: { data: CardData }) {
  const { hero, recipient } = data.config;
  const [stage, change] = useState("loading");
  const story = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => change("closed"), []);
  useEffect(() => {
    if (stage !== "opening") return;
    const timer = setTimeout(() => change("open"), reduce ? 0 : 950);
    return () => clearTimeout(timer);
  }, [stage, reduce]);
  useEffect(() => {
    if (stage === "open") {
      story.current?.focus({ preventScroll: true });
      story.current?.scrollIntoView({
        behavior: reduce ? "instant" : "smooth",
      });
    }
  }, [stage, reduce]);
  const split = hero.accent ? -1 : hero.title.indexOf("&");
  function open() {
    if (stage === "open") {
      story.current?.scrollIntoView({
        behavior: reduce ? "instant" : "smooth",
      });
      return;
    }
    if (stage === "opening") return;
    change("opening");
  }
  return (
    <main>
      <CardControls />
      <section className={"cover " + stage}>
        <Sky />
        <div className="front">
          <div className="inscription">
            <div className="dedication">
              {hero.dedication ?? "For " + recipient.name}
            </div>
            <h1>
              {split < 0 ? (
                <>
                  {hero.title}
                  {hero.accent && (
                    <>
                      {" "}
                      <em>{hero.accent}</em>
                    </>
                  )}
                </>
              ) : (
                <>
                  {hero.title.slice(0, split)}
                  <em>{hero.title.slice(split)}</em>
                </>
              )}
            </h1>
            <p className="subtitle">{hero.subtitle}</p>
          </div>
          <button
            className="packet"
            aria-label={hero.open ?? "Open your letter"}
            disabled={stage === "loading" || stage === "opening"}
            onClick={open}
          >
            {data.photos.slice(0, 2).map((photo) => (
              <img
                key={photo.image}
                className="keepsake"
                src={photo.image}
                alt=""
              />
            ))}
            <span className="envelope">
              <span className="insert">
                <Heart fill="currentColor" />
              </span>
              <img
                src="/envelope.webp"
                alt=""
                width="1100"
                height="733"
                fetchPriority="high"
              />
              <i />
            </span>
          </button>
          <button
            className="gift"
            disabled={stage === "loading" || stage === "opening"}
            onClick={open}
            aria-expanded={stage === "open"}
          >
            <span className="pill">
              <MailOpen size={19} strokeWidth={1.7} />
              {stage === "open"
                ? (hero.reopen ?? "Read again")
                : (hero.open ?? "Open your letter")}
            </span>
          </button>
        </div>
      </section>
      {stage === "open" && (
        <div tabIndex={-1} ref={story} className="outline-none">
          <Story data={data} />
        </div>
      )}
    </main>
  );
}
