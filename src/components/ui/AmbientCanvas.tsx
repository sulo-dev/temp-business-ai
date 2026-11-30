// src/components/ui/AmbientCanvas.tsx
import React from "react";

export function AmbientCanvas({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-sulo-canvas text-sulo-navy">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="animate-orb-slow absolute -right-24 -top-24 h-[460px] w-[460px] rounded-full opacity-25 blur-[110px]"
          style={{
            background: "radial-gradient(circle, #FF9F03 0%, #FC7A0B 45%, transparent 75%)",
          }}
        />
        <div
          className="animate-orb-reverse absolute -left-32 top-[32%] h-[420px] w-[420px] rounded-full opacity-15 blur-[120px]"
          style={{
            background: "radial-gradient(circle, #FA4D09 0%, #FF9F03 55%, transparent 75%)",
          }}
        />
        <div
          className="absolute -bottom-32 right-[15%] h-[380px] w-[380px] rounded-full opacity-10 blur-[120px]"
          style={{
            background: "radial-gradient(circle, #011D58 0%, transparent 70%)",
          }}
        />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}