import { BarChart3, CalendarDays, CalendarRange, Clock3 } from "lucide-react";
import { buildSearch, type AppRoute } from "../../lib/api";
import { cn } from "../../lib/utils";
import type { Bootstrap } from "../../types";

interface ViewTabsProps {
  bootstrap: Bootstrap;
  navigate: (partial: Partial<AppRoute>) => void;
  route: AppRoute;
}

function navHref(route: AppRoute) {
  return buildSearch(route);
}

export function ViewTabs({ bootstrap, navigate, route }: ViewTabsProps) {
  const icons = { s: BarChart3, h: Clock3, d: CalendarDays, m: CalendarRange };
  return (
    <nav
      aria-label={bootstrap.labels.views}
      className="view-navigation"
    >
      {bootstrap.options.pages.map((option) => {
        const href = navHref({
          ...route,
          page: option.id as AppRoute["page"]
        });
        const active = route.page === option.id;
        const Icon = icons[option.id as keyof typeof icons] ?? BarChart3;

        return (
          <a
            key={option.id}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "view-link",
              active
                ? "view-link-active"
                : ""
            )}
            onClick={(event) => {
              if (
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              navigate({ page: option.id as AppRoute["page"] });
            }}
          >
            <Icon aria-hidden="true" />{option.label}
          </a>
        );
      })}
    </nav>
  );
}
