"use client";
import { useEffect, useRef } from "react";

/**
 * Google AdSense Banner Component
 * 
 * Usage:
 *   <AdBanner slot="1234567890" format="auto" />
 *   <AdBanner slot="1234567890" format="rectangle" style={{ width: 300, height: 250 }} />
 * 
 * Set your AdSense Publisher ID in .env.local:
 *   NEXT_PUBLIC_ADSENSE_ID=ca-pub-XXXXXXXXXXXXXXXX
 */
export default function AdBanner({ 
  slot, 
  format = "auto", 
  responsive = true, 
  style = {},
  className = "" 
}) {
  const adRef = useRef(null);
  const isLoaded = useRef(false);

  useEffect(() => {
    // Don't load in development unless explicitly enabled
    const publisherId = process.env.NEXT_PUBLIC_ADSENSE_ID;
    if (!publisherId) return;

    try {
      if (!isLoaded.current && adRef.current) {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        isLoaded.current = true;
      }
    } catch (err) {
      console.error("AdSense error:", err);
    }
  }, []);

  const publisherId = process.env.NEXT_PUBLIC_ADSENSE_ID;

  // Show a placeholder in development
  if (!publisherId) {
    return (
      <div 
        className={`flex items-center justify-center border border-dashed border-white/10 rounded-xl bg-white/[0.02] text-muted-foreground text-xs ${className}`}
        style={{ minHeight: 90, ...style }}
      >
        Ad Space — Set NEXT_PUBLIC_ADSENSE_ID to activate
      </div>
    );
  }

  return (
    <div className={className} style={style}>
      <ins
        ref={adRef}
        className="adsbygoogle"
        style={{ display: "block", ...style }}
        data-ad-client={publisherId}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive={responsive ? "true" : "false"}
      />
    </div>
  );
}
