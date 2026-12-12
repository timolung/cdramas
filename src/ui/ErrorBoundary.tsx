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
            Something broke while loading data.
          </h1>
          <pre className="mt-4 whitespace-pre-wrap rounded border border-border bg-surface p-4 text-sm text-text-muted">
            {this.state.error.message}
          </pre>
          <p className="mt-4 text-sm text-text-dim">
            Fix the record in the source data file (usually
            <code className="mx-1 rounded bg-surface px-1">data/dramas.json</code>)
            and reload.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
