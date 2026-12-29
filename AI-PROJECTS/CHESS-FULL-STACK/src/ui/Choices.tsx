type ChoicesProps<Value> = {
  legend: string;
  options: { label: string; value: Value }[];
  value: Value;
  onChange: (value: Value) => void;
  hideLegend?: boolean;
};

/** One of a few, shown as a single divided bar. */
export function Choices<Value extends string | number | null>({
  legend,
  options,
  value,
  onChange,
  hideLegend = false,
}: ChoicesProps<Value>) {
  return (
    <fieldset className="min-w-0">
      <legend className={hideLegend ? 'sr-only' : 'mb-1 font-medium'}>{legend}</legend>
      <div className="choices">
        {options.map((option) => (
          <label key={option.label}>
            <input
              type="radio"
              name={legend}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
