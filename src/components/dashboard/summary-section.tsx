import { ArrowDownLeft, ArrowUpRight, CalendarDays, CalendarRange, Clock3, Database } from "lucide-react";
import type { Bootstrap, SummaryCard } from "../../types";

export function SummarySection({
  bootstrap,
  cards
}: {
  bootstrap: Bootstrap;
  cards: SummaryCard[];
}) {
  const icons = { hour: Clock3, day: CalendarDays, month: CalendarRange, total: Database };
  return (
    <section
      aria-label={bootstrap.labels.summaryTitle}
      className="summary-grid"
    >
      {cards.map((card) => {
        const Icon = icons[card.id as keyof typeof icons] ?? Database;
        return (<article
          key={card.id}
          className={`summary-card${card.id === "total" ? " summary-card-total" : ""}`}
        >
          <div className="summary-card-heading"><p>{card.label}</p><Icon aria-hidden="true" /></div>
          <p className="summary-value">
            {card.formatted.total}
          </p>
          <div
            className="summary-direction-track"
            aria-hidden="true"
          >
            {card.total > 0 ? (
              <>
                <span
                  className="bg-[var(--rx-bar)]"
                  style={{ width: `${(card.rx / card.total) * 100}%` }}
                />
                <span
                  className="bg-[var(--tx-bar)]"
                  style={{ width: `${(card.tx / card.total) * 100}%` }}
                />
              </>
            ) : null}
          </div>
          <div className="summary-directions">
            <span className="flex items-center gap-1 text-[var(--rx)]">
              <ArrowDownLeft aria-hidden="true" className="h-3 w-3 shrink-0" />
              <span className="summary-direction-label">{bootstrap.labels.in}</span>
              <span className="break-all font-medium tabular-nums">
                {card.formatted.rx}
              </span>
            </span>
            <span className="flex items-center gap-1 text-[var(--tx)]">
              <ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0" />
              <span className="summary-direction-label">{bootstrap.labels.out}</span>
              <span className="break-all font-medium tabular-nums">
                {card.formatted.tx}
              </span>
            </span>
          </div>
        </article>);
      })}
    </section>
  );
}
