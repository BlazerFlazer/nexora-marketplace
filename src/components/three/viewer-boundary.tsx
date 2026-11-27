"use client";
import { Component, type ReactNode } from "react";

/** Keeps a failed WebGL scene (lost context, texture error, missing model) from breaking the page. */
export class ViewerBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("[3d] scene failed, showing fallback", err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
