import { Check } from "lucide-react";

type Option<T extends string> = { value: T; label: string; hint?: string; lang?: string };

type Props<T extends string> = {
  legend: string;
  name: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  /** "rows" stacks large rows with a hint; "pills" lays options out side by side. */
  layout?: "rows" | "pills";
};

// Native radio inputs, so arrow keys, focus and screen readers work without extra code.
export function OptionGroup<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  disabled,
  layout = "rows",
}: Props<T>) {
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-2 text-lg font-semibold">{legend}</legend>
      <div className={layout === "rows" ? "grid gap-2" : "grid grid-cols-3 gap-2"}>
        {options.map((o) => (
          <label
            key={o.value}
            className="group relative flex cursor-pointer flex-col justify-center rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:bg-secondary has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:checked]:ring-1 has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            <span lang={o.lang} className="font-medium">
              {o.label}
            </span>
            {o.hint && <span className="text-base text-muted-foreground">{o.hint}</span>}
            <Check
              aria-hidden="true"
              className="absolute right-3 top-3 hidden size-5 text-primary group-has-[:checked]:block"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
