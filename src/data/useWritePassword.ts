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
      }
      try {
        const result = await write(password);
        setCachedPassword(password);
        return result;
      } catch (err) {
        if (err instanceof WriteUnauthorizedError) {
          clearCachedPassword();
          const retry = await promptPassword(
            "expired",
            "That password didn't match.",
          );
          if (!retry) return null;
          const result = await write(retry);
          setCachedPassword(retry);
          return result;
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
