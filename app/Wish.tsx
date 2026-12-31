import { useEffectEvent, useEffect, useRef, useState } from "react";
import { LockKeyhole, Sparkles } from "lucide-react";
import { previewLetter, sendWish } from "./sendWish";
import type { Config } from "./config";
type Copy = NonNullable<NonNullable<Config["countdown"]>["wish"]>;
type PendingLetter = {
  wish: { card: string; id: string; text: string };
  waitMs: number;
};

function AnotherWish({ onClick }: { onClick: () => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 30_000);
    return () => window.clearTimeout(timer);
  }, []);
  if (!ready) return null;
  return (
    <button type="button" className="pill" onClick={onClick}>
      Make one more wish ♡
    </button>
  );
}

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
  const [lock, setLock] = useState<PendingLetter | null>(null);
  const [retryUnlock, setRetryUnlock] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const busy = state === "sending";

  function startAnother() {
    request.current = "";
    set("");
    setRepeat(true);
    update("ready");
  }

  async function submit(previewOnly = false) {
    update("sending");
    try {
      request.current ||= crypto.randomUUID();
      const wish = { card, id: request.current, text: message };
      const result = previewOnly ? await previewLetter() : await sendWish(wish);
      update(result.status);
      if (result.status === "locked") {
        setRetryUnlock(false);
        setLock({ wish, waitMs: result.waitMs });
      }
      if ("letter" in result) {
        setLock(null);
        onComplete(result.letter);
      }
    } catch {
      update("failed");
    }
  }

  // Midnight retries must reuse the saved wish, even while a new draft is open.
  const recheck = useEffectEvent(async (pending: PendingLetter) => {
    try {
      const result = await sendWish(pending.wish);
      if (lock !== pending) return;
      if (result.status === "locked") {
        setLock({ ...pending, waitMs: result.waitMs });
      } else if ("letter" in result) {
        setLock(null);
        onComplete(result.letter);
      } else {
        setRetryUnlock(true);
      }
    } catch {
      setRetryUnlock(true);
    }
  });

  useEffect(() => {
    if (!lock || retryUnlock) return;
    const timer = window.setTimeout(
      () => void recheck(lock),
      Math.min(lock.waitMs, 2_147_483_647),
    );
    return () => window.clearTimeout(timer);
  }, [lock, retryUnlock]);

  if (state === "saved" || state === "locked" || state === "preview")
    return (
      <div className="wish-confirmation" style={{ minHeight: formHeight }}>
        <div>
          <div className="script" role="status">
            {state === "preview"
              ? "Preview complete. No wish was saved."
              : copy.success}
            {lock && (
              <div>
                <LockKeyhole className="mx-auto my-4" aria-hidden />
                My letter opens at midnight,{" "}
                <time dateTime="2027-01-01T00:00:00+05:30">
                  January 1, 2027 (IST)
                </time>
                .
              </div>
            )}
          </div>
          {lock && retryUnlock && (
            <button
              type="button"
              className="pill"
              onClick={() => {
                setLock({ ...lock, waitMs: 0 });
                setRetryUnlock(false);
              }}
            >
              Try opening my letter again
            </button>
          )}
          <AnotherWish onClick={startAnother} />
        </div>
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
        autoFocus={repeat}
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
