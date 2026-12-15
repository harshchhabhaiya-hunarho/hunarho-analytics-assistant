"use client";

import React, { ReactNode } from "react";

interface AuroraBackgroundProps extends React.HTMLProps<HTMLDivElement> {
  children: ReactNode;
  showRadialGradient?: boolean;
}

export function AuroraBackground({
  className = "",
  children,
  showRadialGradient = true,
  ...props
}: AuroraBackgroundProps) {
  return (
    <div
      className={`relative flex min-h-screen flex-col bg-bg-primary text-text-primary transition-colors print:min-h-0 print:bg-white print:text-[#1f2333] ${className}`}
      {...props}
    >
      <div className="no-print pointer-events-none fixed inset-0 overflow-hidden">
        {/* Soft Hunarho brand radial depth for Light Mode */}
        <div
          className="absolute inset-0 dark:hidden"
          style={{
            background: [
              "radial-gradient(ellipse 68% 48% at 12% 8%, rgba(205, 212, 251, 0.65) 0%, transparent 68%)",
              "radial-gradient(ellipse 52% 42% at 88% 12%, rgba(255, 197, 58, 0.18) 0%, transparent 65%)",
              "radial-gradient(ellipse 40% 34% at 82% 68%, rgba(41, 119, 87, 0.08) 0%, transparent 65%)",
            ].join(", "),
          }}
        />
        {/* Atmospheric Hunarho brand radial depth for Dark Mode */}
        <div
          className="hidden dark:block absolute inset-0"
          style={{
            background: [
              "radial-gradient(ellipse 64% 46% at 14% 10%, rgba(91, 89, 199, 0.22) 0%, transparent 68%)",
              "radial-gradient(ellipse 46% 38% at 88% 14%, rgba(255, 197, 58, 0.08) 0%, transparent 65%)",
              "radial-gradient(ellipse 38% 34% at 82% 72%, rgba(56, 161, 118, 0.10) 0%, transparent 65%)",
            ].join(", "),
          }}
        />
        <div
          className={`
            [--white-gradient:repeating-linear-gradient(100deg,#eef1fc_0%,#eef1fc_7%,transparent_10%,transparent_12%,#eef1fc_16%)]
            [--dark-gradient:repeating-linear-gradient(100deg,#0f111d_0%,#0f111d_7%,transparent_10%,transparent_12%,#0f111d_16%)]
            [--aurora:repeating-linear-gradient(100deg,#36348E_10%,#ffc53a_15%,#CDD4FB_20%,#297757_25%,#414042_30%)]
            [background-image:var(--white-gradient),var(--aurora)]
            dark:[background-image:var(--dark-gradient),var(--aurora)]
            [background-size:300%,_200%]
            [background-position:50%_50%,50%_50%]
            filter blur-[18px]
            after:content-[""] after:absolute after:inset-0
            after:[background-image:var(--white-gradient),var(--aurora)]
            after:dark:[background-image:var(--dark-gradient),var(--aurora)]
            after:[background-size:200%,_100%]
            after:animate-aurora after:[background-attachment:fixed]
            absolute -inset-[10px] opacity-45 dark:opacity-40 will-change-transform
            ${showRadialGradient ? "[mask-image:radial-gradient(ellipse_at_100%_0%,black_25%,transparent_80%)]" : ""}
          `}
        />
      </div>
      <div className="relative z-10 flex w-full max-w-full flex-1 flex-col overflow-x-hidden">{children}</div>
    </div>
  );
}
