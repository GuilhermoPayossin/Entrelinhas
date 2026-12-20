import { useEffect, useRef, type ReactNode } from "react";
import { WikiImage } from "./Showcase";
import { I, type IconName } from "./Graphics";
import { hues, type Hero } from "./catalog";

export function Tool({
  icon,
  label,
  action,
  on,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  action: () => void;
  on?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      className={"tool " + (on ? "on" : "")}
      title={label}
      aria-label={label}
      onClick={action}
      aria-pressed={on}
      disabled={disabled}
    >
      <I k={icon} />
    </button>
  );
}
export function Face({ hero, num = 0 }: { hero: Hero; num?: number }) {
  return (
    <span
      className={"face " + hero}
      style={{ "--hero": hues[hero] } as React.CSSProperties}
      aria-hidden="true"
    >
      <WikiImage hero={hero} kind="card" />
      {num !== 0 && <b>{num}</b>}
    </span>
  );
}
export function Modal({
  title,
  closeLabel,
  close,
  children,
}: {
  title: string;
  closeLabel: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector<HTMLElement>("[aria-current=true]")?.scrollIntoView({
      block: "nearest",
    });
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="sheet">
        <div className="modal-head">
          <h2>{title}</h2>
          <Tool icon="close" label={closeLabel} action={close} />
        </div>
        <div className="scroll">{children}</div>
      </div>
    </dialog>
  );
}
