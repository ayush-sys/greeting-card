import { useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { sendWish } from "./sendWish";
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
  const request = useRef("");
  const busy = state === "sending";
  if (state === "saved" || state === "preview")
    return (
      <div role="status" className="script text-white">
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
        update("sending");
        try {
          request.current ||= crypto.randomUUID();
          const result = await sendWish({
            card,
            id: request.current,
            text: message,
          });
          update(result.status);
          if ("letter" in result) onComplete(result.letter);
        } catch {
          update("failed");
        }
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
      {state === "limited" && (
        <p role="alert">Too many wishes. Please try again later.</p>
      )}
      {(state === "failed" || state === "invalid") && (
        <p role="alert">Couldn’t confirm your wish. Please try again.</p>
      )}
    </form>
  );
}
