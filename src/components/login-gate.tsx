import { Lock } from "lucide-react";
import { Link } from "@/i18n/navigation";

interface LoginGateProps {
  title: string;
  desc: string;
  cta: string;
  nextPath: string;
}

/** Centered card shown on protected pages to signed-out visitors. */
export function LoginGate({ title, desc, cta, nextPath }: LoginGateProps) {
  const href = `/login?next=${encodeURIComponent(nextPath)}`;

  return (
    <div className="wrap flex items-center justify-center py-14 md:py-20">
      <div className="glass-surface w-full max-w-lg rounded-panel p-7 text-center sm:p-9">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-accent-50 text-accent-ink">
          <Lock size={24} strokeWidth={2} aria-hidden="true" />
        </span>
        <h1 className="display mt-5 text-2xl sm:text-3xl">{title}</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted sm:text-body">
          {desc}
        </p>
        <Link href={href} className="btn btn-primary btn-lg mt-6">
          {cta}
        </Link>
      </div>
    </div>
  );
}
