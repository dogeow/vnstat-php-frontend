import { Component, type ReactNode } from "react";

interface ChartBoundaryProps {
  children: ReactNode;
  message: string;
  reloadLabel: string;
}

export class ChartBoundary extends Component<ChartBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <section role="alert" className="traffic-chart-card">
        <p className="text-sm font-semibold">{this.props.message}</p>
        <button
          type="button"
          className="control-button mt-3"
          onClick={() => window.location.reload()}
        >
          {this.props.reloadLabel}
        </button>
      </section>
    );
  }
}
