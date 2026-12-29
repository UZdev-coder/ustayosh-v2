"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/cn";

export function avatarInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return `${first}${second}`.toUpperCase();
}

interface AvatarProps {
  name: string;
  image: string | null | undefined;
  size?: number;
  className?: string;
}

/** Photo avatar with a graceful initials fallback (handles broken user URLs). */
export function Avatar({ name, image, size = 36, className }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(image) && failedSrc !== image;

  if (!showImage) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex shrink-0 select-none items-center justify-center rounded-full bg-accent-100 font-bold text-accent-ink",
          className,
        )}
        style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.36)) }}
      >
        {avatarInitials(name)}
      </span>
    );
  }

  return (
    <Image
      key={image}
      src={image as string}
      alt={name}
      width={size}
      height={size}
      unoptimized
      className={cn("shrink-0 rounded-full object-cover", className)}
      style={{ width: size, height: size }}
      onError={() => setFailedSrc(image ?? null)}
    />
  );
}
