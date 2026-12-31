import { useEffectEvent, useEffect, useRef, useState } from "react";
import { LockKeyhole, Sparkles } from "lucide-react";
import { previewLetter, sendWish } from "./sendWish";
import type { Config } from "./config";
type Copy = NonNullable<NonNullable<Config["countdown"]>["wish"]>;
export default function Wish({
  card,
  copy,
  preview,
  onComplete,
  sender,
}: {
  card: string;
  copy: Copy;
  preview: boolean;
  onComplete: (letter: Config["letter"]) => void;
  sender: string;
}) {
  const [message, set] = useState("");
  const [state, update] = useState<
    "ready" | "sending" | Awaited<ReturnType<typeof sendWish>>["status"]
  >("ready");
  const [formHeight, setFormHeight] = useState(0);
  const request = useRef("");
  const [lock, setLock] = useState<{ waitMs: number } | null>(null);
  const busy = state === "sending";
  async function submit(previewOnly = false) {
    update("sending");
    try {
      // The database recognises the same ID and message on the midnight recheck.
      request.current ||= crypto.randomUUID();
      const result = previewOnly
        ? await previewLetter()
        : await sendWish({
            card,
            id: request.current,
            text: message,
          });
      update(result.status);
      if (result.status === "locked") setLock({ waitMs: result.waitMs });
      if ("letter" in result) {
        setLock(null);
        onComplete(result.letter);
      }
    } catch {
      update("failed");
    }
  }
  const recheck = useEffectEvent(() => void submit());

  useEffect(() => {
    if (!lock || state !== "locked") return;
    const timer = window.setTimeout(
      () => recheck(),
      Math.min(lock.waitMs, 2_147_483_647),
    );
    return () => window.clearTimeout(timer);
  }, [lock, state]);

  if (lock)
    return (
      <div
        className="wish-confirmation script"
        style={{ minHeight: formHeight }}
        role="status"
      >
        <div>
          <LockKeyhole className="mx-auto mb-4" aria-hidden />
          <div>Your wish is saved ♡</div>
          {busy ? (
            "Opening your letter…"
          ) : state === "locked" ? (
            <div>
              My letter opens at midnight,{" "}
              <time dateTime="2027-01-01T00:00:00+05:30">
                January 1, 2027 (IST)
              </time>
              .
            </div>
          ) : (
            <button
              type="button"
              className="pill"
              onClick={() => void submit()}
            >
              Try opening my letter again
            </button>
          )}
        </div>
      </div>
    );
  if (state === "saved" || state === "preview")
    return (
      <div
        role="status"
        className="wish-confirmation script"
        style={{ minHeight: formHeight }}
      >
        {state === "preview"
          ? "Preview complete. No wish was saved."
          : copy.success}
      </div>
    );
  return (
    <form
      className="wish"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !message.trim()) return;
        // Preserve the scroll position while the form changes to the confirmation.
        setFormHeight(e.currentTarget.offsetHeight);
        await submit();
      }}
    >
      <label htmlFor="wish">{copy.label}</label>
      <textarea
        id="wish"
        value={message}
        placeholder={copy.placeholder}
        rows={4}
        required
        maxLength={1000}
        disabled={busy}
        onChange={(e) => {
          set(e.target.value);
          request.current = "";
          update("ready");
        }}
      />
      <small>
        {preview
          ? "Local preview · No wish will be saved."
          : `Your wish will be saved for ${sender}.`}
      </small>
      <button type="submit" disabled={!message.trim() || busy} className="pill">
        <Sparkles size={18} />
        {busy ? "Saving…" : copy.button}
      </button>
      {process.env.NODE_ENV === "development" && (
        <button
          type="button"
          className="block mx-auto mt-3 text-sm underline"
          disabled={busy}
          onClick={(e) => {
            setFormHeight(e.currentTarget.form?.offsetHeight ?? 0);
            void submit(true);
          }}
        >
          Preview letter without saving
        </button>
      )}
      {state === "limited" && (
        <p role="alert">Too many wishes. Please try again later.</p>
      )}
      {(state === "failed" || state === "invalid") && (
        <p role="alert">Couldn’t confirm your wish. Please try again.</p>
      )}
    </form>
  );
}
