"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  refId: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    refId: "",
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const refId = `ERR_UI_${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    this.setState({ errorInfo, refId });
    console.error("ErrorBoundary caught an error", error, errorInfo, refId);
  }

  public handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      refId: "",
    });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const isDev = process.env.NODE_ENV === "development";

      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#06111f] p-6 text-center text-white">
          <div className="w-full max-w-lg rounded-[2rem] border border-white/10 bg-[#07111f]/90 p-8 shadow-[0_24px_80px_rgba(2,8,23,0.35)] backdrop-blur-md">
            {/* Branded Error Icon */}
            <div className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-full bg-rose-500/10 text-rose-400">
              <svg fill="none" viewBox="0 0 24 24" strokeWidth="2.2" stroke="currentColor" className="h-8 w-8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>

            <h1 className="text-2xl font-black mb-2">حدث خطأ غير متوقع</h1>
            <p className="text-sm text-slate-400 mb-6 leading-7">
              نعتذر عن ذلك. لقد واجه النظام مشكلة فنية غير متوقعة. تم تسجيل المشكلة وحفظ رمز المرجع للمتابعة.
            </p>

            {/* Reference ID Block */}
            <div className="mb-6 rounded-2xl bg-slate-900/60 p-4 border border-white/5 font-mono text-xs">
              <span className="text-slate-400 font-bold block mb-1">رمز المرجع (Reference ID):</span>
              <span className="text-cyan-400 font-black text-sm">{this.state.refId || "GENERATING..."}</span>
            </div>

            {/* Dev Stack Trace */}
            {isDev && this.state.error && (
              <div className="mb-6 max-h-48 overflow-y-auto rounded-2xl bg-rose-950/20 border border-rose-500/10 p-4 text-right text-xs font-mono text-rose-300">
                <p className="font-bold mb-1">{this.state.error.toString()}</p>
                <pre className="whitespace-pre-wrap">{this.state.errorInfo?.componentStack}</pre>
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row justify-center">
              <button
                type="button"
                onClick={this.handleReset}
                className="rounded-2xl bg-cyan-400 px-6 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 active:scale-95 shadow-[0_0_20px_rgba(34,211,238,0.25)]"
              >
                تحديث الصفحة
              </button>
              <a
                href="/"
                className="rounded-2xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/10 active:scale-95"
              >
                العودة للرئيسية
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
