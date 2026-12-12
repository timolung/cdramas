import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { ErrorBoundary } from "./ui/ErrorBoundary.tsx";
import { Layout } from "./ui/Layout.tsx";
import { PasswordProvider } from "./data/PasswordProvider.tsx";
import { Home } from "./home/Home.tsx";
import { Continue } from "./continue/Continue.tsx";
import { Watch } from "./watch/Watch.tsx";

export function App() {
  return (
    <ErrorBoundary>
      <PasswordProvider>
        <HashRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/continue" element={<Continue />} />
              <Route path="/watch/:slug/:episode" element={<Watch />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </HashRouter>
      </PasswordProvider>
    </ErrorBoundary>
  );
}
