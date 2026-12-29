"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectMenuProps {
  value: string;
  options: ReadonlyArray<SelectOption>;
  onChange: (value: string) => void;
  ariaLabel?: string;
  id?: string;
  icon?: ReactNode;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  variant?: "field" | "hero" | "compact";
  className?: string;
  hideChevron?: boolean;
}

interface Placement {
  alignRight: boolean;
  up: boolean;
}

const INITIAL_PLACEMENT: Placement = { alignRight: false, up: false };

/**
 * Accessible custom select: a glass trigger button and a frosted listbox.
 * Supports pointer, Arrow/Home/End/Escape/Tab keys, flip-up and right alignment
 * near the viewport edges, and a visible selected state with a check mark.
 */
export function SelectMenu({
  value,
  options,
  onChange,
  ariaLabel,
  id,
  icon,
  invalid = false,
  describedBy,
  disabled = false,
  size = "md",
  variant = "field",
  className,
  hideChevron = false,
}: SelectMenuProps) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<Placement>(INITIAL_PLACEMENT);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const initialFocusRef = useRef(0);

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const selectedLabel = selectedOption?.label ?? options[0]?.label ?? "";
  const selectedIndexRef = useRef(selectedIndex >= 0 ? selectedIndex : 0);
  selectedIndexRef.current = selectedIndex >= 0 ? selectedIndex : 0;

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const trigger = triggerRef.current;

    if (menu && trigger) {
      const menuRect = menu.getBoundingClientRect();
      const triggerRect = trigger.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const alignRight =
        triggerRect.left + menuRect.width > viewportWidth - 12 &&
        triggerRect.right - menuRect.width >= 12;
      const up =
        triggerRect.bottom + menuRect.height > viewportHeight - 12 &&
        triggerRect.top - menuRect.height - 8 >= 12;
      setPlacement((previous) =>
        previous.alignRight === alignRight && previous.up === up
          ? previous
          : { alignRight, up },
      );
    }

    const items = Array.from(
      menu?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [],
    );
    const target = items[initialFocusRef.current] ?? items[selectedIndexRef.current] ?? items[0];
    target?.focus();

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleResize() {
      setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [open]);

  function openAt(index?: number) {
    initialFocusRef.current =
      index ?? (selectedIndexRef.current >= 0 ? selectedIndexRef.current : 0);
    setPlacement(INITIAL_PLACEMENT);
    setOpen(true);
  }

  function close(returnFocus = false) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  function choose(nextValue: string) {
    setOpen(false);
    if (nextValue !== value) onChange(nextValue);
    triggerRef.current?.focus();
  }

  function handleTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (open) {
        const items = Array.from(
          menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [],
        );
        const current = items.indexOf(document.activeElement as HTMLButtonElement);
        const next =
          event.key === "ArrowDown"
            ? (current + 1 + items.length) % items.length
            : (current - 1 + items.length) % items.length;
        items[next]?.focus();
      } else {
        openAt();
      }
    }
  }

  function handleListKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [],
    );
    if (items.length === 0) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);

    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(current + 1 + items.length) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(current - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    } else if (event.key === "Tab") {
      close();
    }
  }

  const triggerClass = cn(
    "select-trigger",
    size === "sm" && "select-trigger-sm",
    variant === "hero" && "select-trigger-hero",
    variant === "compact" && "select-trigger-compact",
    invalid && "select-trigger-invalid",
  );

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onClick={() => {
          if (open) close();
          else openAt();
        }}
        onKeyDown={handleTriggerKeyDown}
        className={triggerClass}
      >
        {icon ? (
          <span className="select-trigger-icon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <span className="select-trigger-label">{selectedLabel}</span>
        {hideChevron ? null : (
          <ChevronDown
            size={16}
            strokeWidth={2.2}
            aria-hidden="true"
            className="select-trigger-chevron"
          />
        )}
      </button>

      {open ? (
        <div
          ref={menuRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabel ? undefined : id}
          data-align={placement.alignRight ? "right" : undefined}
          data-placement={placement.up ? "up" : undefined}
          onKeyDown={handleListKeyDown}
          className="select-menu fade-in"
        >
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                tabIndex={-1}
                onClick={() => choose(option.value)}
                className="select-option"
              >
                <span className="select-option-text">{option.label}</span>
                {selected ? (
                  <Check size={15} strokeWidth={2.6} aria-hidden="true" className="shrink-0" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
