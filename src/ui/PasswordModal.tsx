import { useEffect, useRef, useState } from "react";
import type { PromptReason } from "../data/useWritePassword.ts";

type Props = {
  reason: PromptReason;
  onSubmit: (password: string) => void;
  onCancel: () => void;
  errorMessage?: string;
};

export function PasswordModal({
  reason,
  onSubmit,
  onCancel,
  errorMessage,
}: Props) {
  const [pw, setPw] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onCancel}
    >
      <form
        className="w-full max-w-sm rounded-lg border border-border bg-surface p-5 text-text"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (pw) onSubmit(pw);
        }}
      >
        <h2 className="text-lg font-semibold">
          {reason === "first-write"
            ? "Enter your write password"
            : "Password expired — enter again"}
        </h2>
        <p className="mt-1 text-sm text-text-muted">
          Needed once per device to save changes to your sheet.
        </p>
        <input
          ref={inputRef}
          type="password"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="mt-4 w-full rounded border border-border bg-bg px-3 py-2 text-base outline-none focus:border-accent"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
        {errorMessage ? (
          <p className="mt-2 text-sm text-warn">{errorMessage}</p>
        ) : null}
        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={!pw}
            className="flex-1 rounded bg-accent px-4 py-2 text-sm font-medium text-accent-fg disabled:opacity-40"
          >
            Save
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-border px-4 py-2 text-sm text-text-muted"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
