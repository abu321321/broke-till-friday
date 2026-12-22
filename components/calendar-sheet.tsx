import type { ReactNode } from "react";

/** One pane of glass with a title row. Things inside it use plain fills, never a second pane of glass. */
export default function CalendarSheet({
  left,
  right,
  alarm = false,
  className = "",
  children,
}: {
  left: ReactNode;
  right?: ReactNode;
  alarm?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`glass rounded-[2rem] p-5 sm:p-7 ${alarm ? "glass-alarm" : ""} ${className}`}>
      <div className="mb-5 flex items-baseline justify-between gap-4 font-semibold">
        <span className={alarm ? "text-bad" : ""}>{left}</span>
        {right && <span className="text-base font-medium text-soft">{right}</span>}
      </div>
      {children}
    </div>
  );
}
