"use client";
import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/** next/image with a graceful fallback when a provider image is broken or unreachable. */
export function SafeImage({ className, alt, ...props }: ImageProps) {
  const [broken, setBroken] = useState(false);
  if (broken || !props.src) {
    return (
      <span role="img" aria-label={alt} className={cn("absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-2 text-ink-2", className?.includes("absolute") ? "" : "")}>
        <ImageOff className="h-6 w-6" aria-hidden />
        <span className="max-w-[80%] truncate text-[11px]">{alt}</span>
      </span>
    );
  }
  return <Image alt={alt} className={className} onError={() => setBroken(true)} {...props} />;
}
