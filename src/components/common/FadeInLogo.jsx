import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// A business logo that appears in one smooth fade once it has fully loaded, instead of drawing in strip by strip.
// Until then (or if it fails) the business's first letter shows in its place, so the space never jumps.
export default function FadeInLogo({ src, name, className, letterClassName }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef(null);
  // Already in the browser cache: onLoad may have fired before React attached it.
  useEffect(() => {
    setLoaded(false); setFailed(false);
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) setLoaded(true);
  }, [src]);
  const letter = String(name || "?").charAt(0).toUpperCase();
  return (
    <div className={cn("relative overflow-hidden shrink-0", className)}>
      <div aria-hidden="true" className={cn("absolute inset-0 flex items-center justify-center font-bold bg-outside/10 text-outside transition-opacity duration-300", loaded && !failed ? "opacity-0" : "opacity-100", letterClassName)}>{letter}</div>
      {src && !failed && (
        <img ref={imgRef} src={src} alt="" decoding="async" onLoad={() => setLoaded(true)} onError={() => setFailed(true)}
          className={cn("absolute inset-0 w-full h-full object-cover transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")} />
      )}
    </div>
  );
}
