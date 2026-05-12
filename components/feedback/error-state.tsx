"use client";

export default function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[2rem] border border-rose-500/20 bg-rose-500/10 p-8 text-center text-rose-200">
      <svg
        className="mb-4 h-12 w-12 text-rose-400"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        ></path>
      </svg>
      <p className="text-sm font-bold md:text-base">{message}</p>
      {retry ? (
        <button
          type="button"
          onClick={retry}
          className="mt-4 rounded-xl bg-rose-500/20 px-5 py-2 text-sm font-bold text-rose-300 transition hover:bg-rose-500/30"
        >
          إعادة المحاولة
        </button>
      ) : null}
    </div>
  );
}
