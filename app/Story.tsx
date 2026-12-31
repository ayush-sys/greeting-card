import { useState, useRef, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Heart, Mail, Moon, ChevronRight, ChevronLeft, X } from "lucide-react";
import Wish from "./Wish";
import type { Config, CardData, Photo } from "./config";

function Reveal({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.65 }}
    >
      {children}
    </motion.div>
  );
}

function Gallery({
  photos,
  memories,
}: {
  photos: Photo[];
  memories: NonNullable<Config["memories"]>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, select] = useState(0);
  function shift(by: number) {
    select((i) => (i + by + photos.length) % photos.length);
  }
  return (
    <section className="scrap">
      <h2>{memories.title}</h2>
      {memories.subtitle && <p className="script">{memories.subtitle}</p>}
      <div className="collection">
        {photos.map((photo, i) => (
          <button
            key={i}
            className="photo"
            onClick={() => {
              select(i);
              dialog.current?.showModal();
            }}
          >
            <img src={photo.image} alt="" loading="lazy" />
            {photo.caption}
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-label="Memory gallery"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") shift(-1);
          if (e.key === "ArrowRight") shift(1);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <button
          aria-label="Close gallery"
          className="absolute top-4 right-4"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <img src={photos[index].image} alt={photos[index].caption} />
        <div className="flex items-center justify-center gap-4 mt-3">
          <button aria-label="Previous photo" onClick={() => shift(-1)}>
            <ChevronLeft />
          </button>
          <span className="script">{photos[index].caption}</span>
          <button aria-label="Next photo" onClick={() => shift(1)}>
            <ChevronRight />
          </button>
        </div>
      </dialog>
    </section>
  );
}
function LoveNotes({
  collection,
}: {
  collection: NonNullable<Config["loveNotes"]>;
}) {
  const popup = useRef<HTMLDialogElement>(null);
  const [index, select] = useState(0);
  const note = collection.notes[index];
  return (
    <section>
      <h2>{collection.title}</h2>
      <div className="collection notes">
        {collection.notes.map((item, i) => (
          <button
            key={i}
            className="note"
            aria-haspopup="dialog"
            onClick={() => {
              select(i);
              popup.current?.showModal();
              popup.current?.scrollTo(0, 0);
            }}
          >
            <Mail className="mx-auto mb-3" strokeWidth={1.3} size={38} />
            {item.title}
          </button>
        ))}
      </div>
      <dialog
        ref={popup}
        className="note-popup"
        aria-labelledby="note-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="note-paper">
          <button
            className="absolute right-2 top-2"
            aria-label="Close note"
            onClick={() => popup.current?.close()}
          >
            <X size={20} />
          </button>
          <Heart
            className="mx-auto mb-4"
            size={24}
            fill="currentColor"
            aria-hidden
          />
          <h3 id="note-title" className="script">
            {note.title}
          </h3>
          <p>{note.message}</p>
        </div>
      </dialog>
    </section>
  );
}
function Night({
  section,
  data,
  onComplete,
}: {
  section: NonNullable<Config["countdown"]>;
  onComplete: (letter: Config["letter"]) => void;
  data: CardData;
}) {
  const [burst, setBurst] = useState(false);
  return (
    <section className="night">
      <div className="night-copy">
        <Moon
          size={54}
          strokeWidth={1}
          className="mx-auto mb-5"
          fill="#fff4ce"
        />
        <h2>{section.title}</h2>
        <p>{section.message}</p>
      </div>
      {section.wish && (
        <Wish
          card={data.id}
          sender={data.config.sender.name}
          preview={data.preview}
          copy={section.wish}
          onComplete={(letter) => {
            setBurst(true);
            onComplete(letter);
          }}
        />
      )}
      {burst && (
        <div className="burst" aria-hidden>
          {Array.from({ length: 48 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 37) % 100) + "%",
                animationDelay: (i % 7) * 0.1 + "s",
              }}
            >
              {i % 3 ? "✦" : "♥"}
            </i>
          ))}
        </div>
      )}
    </section>
  );
}
export default function Story({ data }: { data: CardData }) {
  const [letter, setLetter] = useState<Config["letter"]>();
  const [open, setOpen] = useState(false);
  const stationery = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!letter) return;
    const timer = window.setTimeout(() => setOpen(true), 2000);
    return () => window.clearTimeout(timer);
  }, [letter]);
  useEffect(() => {
    if (!open || document.activeElement?.id === "wish") return;
    stationery.current?.focus({ preventScroll: true });
    stationery.current?.scrollIntoView({
      behavior: reduced ? "instant" : "smooth",
      block: "start",
    });
  }, [open, reduced]);
  const { relationship, memories, loveNotes, countdown, sender } = data.config;
  return (
    <div className="story">
      {relationship && (
        <section>
          <Reveal>
            <Heart className="mx-auto mb-5" color="var(--color-primary)" />
            <h2>{relationship.title}</h2>
            <p>{relationship.message}</p>
          </Reveal>
        </section>
      )}
      {memories && data.photos.length > 0 && (
        <Gallery memories={memories} photos={data.photos} />
      )}
      {loveNotes && <LoveNotes collection={loveNotes} />}
      {countdown && (
        <Night section={countdown} data={data} onComplete={setLetter} />
      )}
      {open && letter && (
        <section
          ref={stationery}
          tabIndex={-1}
          aria-labelledby="letter-title"
          className="stationery outline-none"
        >
          <motion.article
            initial={reduced ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 id="letter-title">{letter.salutation}</h2>
            {letter.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            <div className="script mt-8">
              {letter.signature}
              <br />
              {sender.name}
            </div>
          </motion.article>
        </section>
      )}
    </div>
  );
}
