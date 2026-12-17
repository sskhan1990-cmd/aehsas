import { StrictMode, Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/index.css";
import App from "./App";

class Boundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() { return { err: true }; }
  render() {
    return this.state.err ? (
      <div className="flex min-h-screen items-center justify-center p-6 text-center"><div><h1 className="text-xl font-semibold">Something went wrong</h1><p className="mt-2 text-sm text-muted-foreground">Your data is safe. Reload the page to continue.</p>
        <button className="mt-5 rounded-xl bg-primary px-5 py-2.5 font-semibold text-white" onClick={() => location.reload()}>Reload</button></div></div>
    ) : this.props.children;
  }
}
createRoot(document.getElementById("root")!).render(<StrictMode><Boundary><App /></Boundary></StrictMode>);
