import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info } from "./icons";

export type BannerVariant = "info" | "success" | "warning" | "error";

export interface BannerProps {
  variant?: BannerVariant;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}

export default function Banner({
  variant = "info",
  title,
  children,
  actions,
}: BannerProps) {
  const Icon =
    variant === "error" ? CircleAlert : variant === "success" ? CircleCheck : variant === "warning" ? CircleAlert : Info;
  return (
    <div
      className={`banner banner-${variant}`}
      role={variant === "error" ? "alert" : variant === "success" ? "status" : undefined}
    >
      <Icon size={20} className="banner-icon" />
      <div className="banner-body">
        <p className="banner-title">{title}</p>
        {children ? <div className="banner-text">{children}</div> : null}
        {actions ? <div className="banner-actions">{actions}</div> : null}
      </div>
    </div>
  );
}
