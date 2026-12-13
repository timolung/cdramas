import { Component, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error("cdramas: fatal", error);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-2xl p-8 text-text">
          <h1 className="font-display text-2xl text-warn">
            Something went wrong rendering the site.
          </h1>
          <pre className="mt-4 whitespace-pre-wrap rounded border border-border bg-surface p-4 text-sm text-text-muted">
            {this.state.error.message}
          </pre>
          <p className="mt-4 text-sm text-text-dim">
            The error above has the detail. Common causes: a bad record in
            <code className="mx-1 rounded bg-surface px-1">data/dramas.json</code>
            (reload after fixing), or a transient player / network failure
            (reloading usually clears it).
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
