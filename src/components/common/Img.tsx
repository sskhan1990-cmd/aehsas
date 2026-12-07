import { useState } from "react";
import { ImageOff } from "lucide-react";

export function Img({ src, alt, className = "" }: { src?: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div className={`flex items-center justify-center bg-secondary text-muted-foreground ${className}`}><ImageOff className="size-5" /></div>;
  }
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}
