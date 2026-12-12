import { createContext, useContext, type ReactNode } from "react";
import { PasswordModal } from "../ui/PasswordModal.tsx";
import { useWritePassword } from "./useWritePassword.ts";

type WriteCtx = ReturnType<typeof useWritePassword>["withPassword"];

const Ctx = createContext<WriteCtx | null>(null);

export function PasswordProvider({ children }: { children: ReactNode }) {
  const { prompt, error, onSubmit, onCancel, withPassword } =
    useWritePassword();

  return (
    <Ctx.Provider value={withPassword}>
      {children}
      {prompt ? (
        <PasswordModal
          reason={prompt.reason}
          onSubmit={onSubmit}
          onCancel={onCancel}
          errorMessage={error}
        />
      ) : null}
    </Ctx.Provider>
  );
}

export function useWrite(): WriteCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useWrite must be used inside PasswordProvider");
  return ctx;
}
