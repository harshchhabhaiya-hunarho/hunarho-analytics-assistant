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
      className={`relative flex min-h-screen flex-col bg-bg-primary text-text-primary transition-colors ${className}`}
      {...props}
    >
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className={`
            [--white-gradient:repeating-linear-gradient(100deg,#ffffff_0%,#ffffff_7%,transparent_10%,transparent_12%,#ffffff_16%)]
            [--dark-gradient:repeating-linear-gradient(100deg,#000000_0%,#000000_7%,transparent_10%,transparent_12%,#000000_16%)]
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
            absolute -inset-[10px] opacity-35 dark:opacity-40 will-change-transform
            ${showRadialGradient ? "[mask-image:radial-gradient(ellipse_at_100%_0%,black_10%,transparent_70%)]" : ""}
          `}
        />
      </div>
      <div className="relative z-10 flex min-h-screen w-full max-w-full flex-col overflow-x-hidden">{children}</div>
    </div>
  );
}
