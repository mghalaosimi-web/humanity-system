"use client";

type UserAvatarProps = {
  name: string;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg";
  rounded?: "xl" | "full";
  className?: string;
};

const sizeClassMap = {
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-16 w-16 text-xl",
} as const;

export default function UserAvatar({
  name,
  imageUrl,
  size = "md",
  rounded = "xl",
  className = "",
}: UserAvatarProps) {
  const normalizedName = String(name || "").trim();
  const initials = getInitials(normalizedName);
  const shapeClass = rounded === "full" ? "rounded-full" : "rounded-2xl";
  const sizeClass = sizeClassMap[size];

  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={normalizedName || "صورة المستخدم"}
        className={`${sizeClass} ${shapeClass} object-cover ring-1 ring-white/10 ${className}`.trim()}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} ${shapeClass} grid place-items-center bg-[linear-gradient(135deg,var(--accent),var(--accent-strong),#0f172a)] font-black text-slate-950 shadow-[0_10px_30px_var(--accent-ring)] ${className}`.trim()}
      aria-label={normalizedName || "مستخدم"}
    >
      {initials}
    </div>
  );
}

function getInitials(name: string) {
  if (!name) {
    return "م";
  }

  const parts = name.split(/\s+/).filter(Boolean);
  const first = parts[0]?.charAt(0) ?? "";
  const second = parts[1]?.charAt(0) ?? parts[0]?.charAt(1) ?? "";
  return `${first}${second}`.toUpperCase() || "م";
}
