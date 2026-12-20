import { renderToStaticMarkup } from "react-dom/server";
import GateDemo from "@/components/landing/motion/GateDemo";

export function render(): string {
  return renderToStaticMarkup(<GateDemo />);
}
