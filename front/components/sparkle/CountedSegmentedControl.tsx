import { cn } from "@uday-tt/sparkle";

interface CountedSegmentedControlItem<Value extends string> {
  count: number;
  label: string;
  value: Value;
}

interface CountedSegmentedControlProps<Value extends string> {
  ariaLabel: string;
  items: CountedSegmentedControlItem<Value>[];
  onChange: (value: Value) => void;
  value: Value;
}

/**
 * The approved design's counted segmented control (People's
 * Members/Invitations switch, the Pods view switch): a pill group where the
 * active item is raised on the panel background and each item carries a count.
 */
export function CountedSegmentedControl<Value extends string>({
  ariaLabel,
  items,
  onChange,
  value,
}: CountedSegmentedControlProps<Value>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-muted-background p-0.5"
    >
      {items.map((item) => {
        const isSelected = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium transition-colors",
              isSelected
                ? "bg-panel-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
            <span className="text-[11.5px] font-semibold text-faint">
              {item.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
