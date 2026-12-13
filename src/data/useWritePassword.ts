import { useCallback, useState } from "react";
import {
  clearCachedPassword,
  getCachedPassword,
  setCachedPassword,
} from "./password.ts";
import { WriteLockedOutError, WriteUnauthorizedError } from "./sync.ts";

export type PromptReason = "first-write" | "expired";

type Prompt = {
  reason: PromptReason;
  resolve: (pw: string | null) => void;
};

export function useWritePassword() {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);

  const promptPassword = useCallback(
    (reason: PromptReason, message?: string): Promise<string | null> =>
      new Promise((resolve) => {
        setError(message);
        setPrompt({ reason, resolve });
      }),
    [],
  );

  const resolvePrompt = useCallback(
    (pw: string | null) => {
      prompt?.resolve(pw);
      setPrompt(null);
    },
    [prompt],
  );

  const withPassword = useCallback(
    async <T>(write: (password: string) => Promise<T>): Promise<T | null> => {
      let password = getCachedPassword();
      if (!password) {
        password = await promptPassword("first-write");
        if (!password) return null;
        // Cache immediately on submit so a failed write (network, 500, etc.)
        // doesn't make us re-prompt forever. The 401 branch below clears the
        // cache when the server actually rejects the password.
        setCachedPassword(password);
      }
      try {
        return await write(password);
      } catch (err) {
        if (err instanceof WriteUnauthorizedError) {
          clearCachedPassword();
          const retry = await promptPassword(
            "expired",
            "That password didn't match.",
          );
          if (!retry) return null;
          setCachedPassword(retry);
          return await write(retry);
        }
        if (err instanceof WriteLockedOutError) {
          setError("Too many bad attempts. Try again in 15 minutes.");
          throw err;
        }
        throw err;
      }
    },
    [promptPassword],
  );

  return {
    prompt,
    error,
    onSubmit: (pw: string) => resolvePrompt(pw),
    onCancel: () => resolvePrompt(null),
    withPassword,
  };
}
