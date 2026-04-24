import { useEffect, useState } from "react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Label } from "~/components/ui/label";
import { Input } from "~/components/ui/input";
import { Checkbox } from "~/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { SlidersHorizontal, X } from "lucide-react";
import { useDebounce } from "~/lib/hooks/useDebounce";
import { useTranslation } from "react-i18next";

export type FilterOption = { label: string; value: string };
export type FilterConfig = {
  key: string;
  label: string;
  type:
    | "select"
    | "multi-select"
    | "date-range"
    | "boolean"
    | "text"
    | "number-range";
  options?: FilterOption[];
  operator?: string;
  multiOperator?: string;
  dateFromOperator?: string;
  dateToOperator?: string;
  useBtw?: boolean;
  booleanLabels?: Record<"true" | "false", string>;
};

interface DataTableFiltersProps {
  filters: FilterConfig[];
  activeFilters: Record<string, string>;
  onFilterChange: (key: string, value: string | undefined) => void;
  onClearAll: () => void;
  onReset?: () => void;
  enableDebounce?: boolean;
}

export function DataTableFilters({
  filters,
  activeFilters,
  onFilterChange,
  onClearAll,
  onReset,
  enableDebounce = false,
}: DataTableFiltersProps) {
  const { t } = useTranslation();
  const ALL_OPTION_VALUE = "__all__";
  const [open, setOpen] = useState(false);
  const [dateValues, setDateValues] = useState<Record<string, string>>({});
  const [numberValues, setNumberValues] = useState<Record<string, string>>({});
  const [textInputs, setTextInputs] = useState<Record<string, string>>({});
  const debouncedTextInputs = useDebounce(textInputs, 500);

  // ─── debounce text inputs ──────────────────────────────────
  useEffect(() => {
    if (!enableDebounce) return;
    Object.entries(debouncedTextInputs).forEach(([key, value]) => {
      const filter = filters.find((f) => f.key === key);
      const op = filter?.operator || "$ilike";
      onFilterChange(key, value ? `${op}:${value}` : undefined);
    });
  }, [debouncedTextInputs]);

  // ─── sync textInputs when activeFilters cleared externally ─
  useEffect(() => {
    const textKeys = filters.filter((f) => f.type === "text").map((f) => f.key);
    setTextInputs((prev) => {
      const next = { ...prev };
      textKeys.forEach((key) => {
        if (!activeFilters[key]) delete next[key];
      });
      return next;
    });
  }, [activeFilters]);

  // ─── active count ──────────────────────────────────────────
  const activeCount = filters.filter((f) => {
    if (f.type === "date-range" && !f.useBtw) {
      return activeFilters[`${f.key}_gte`] || activeFilters[`${f.key}_lte`];
    }
    return !!activeFilters[f.key];
  }).length;

  // ─── helpers ───────────────────────────────────────────────
  const getRawValue = (value: string) => {
    const idx = value.indexOf(":");
    return idx !== -1 ? value.slice(idx + 1) : value;
  };

  const getOperatorPrefix = (value: string) => {
    const idx = value.indexOf(":");
    return idx !== -1 ? value.slice(0, idx) : null;
  };

  const getMultiValues = (key: string): string[] => {
    const val = activeFilters[key];
    if (!val) return [];
    return getRawValue(val).split(",").filter(Boolean);
  };

  const toggleMultiValue = (key: string, value: string, op = "$in") => {
    const current = getMultiValues(key);
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onFilterChange(
      key,
      next.length > 0 ? `${op}:${next.join(",")}` : undefined,
    );
  };

  const buildBtwValue = (
    from: string,
    to: string,
    fromOp = "$gte",
    toOp = "$lte",
  ) => {
    if (from && to) return `$btw:${from},${to}`;
    if (from) return `${fromOp}:${from}`;
    if (to) return `${toOp}:${to}`;
    return undefined;
  };

  // ─── reset / clear ─────────────────────────────────────────
  const handleReset = () => {
    setDateValues({});
    setNumberValues({});
    setTextInputs({});
    onClearAll();
    onReset?.();
  };

  const handleClearAll = () => {
    setDateValues({});
    setNumberValues({});
    setTextInputs({});
    onClearAll();
  };

  const clearTextInput = (key: string) => {
    setTextInputs((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  // ─── badge display label ───────────────────────────────────
  const getDisplayLabel = (
    config: FilterConfig | undefined,
    rawValue: string,
  ) => {
    if (config?.type === "boolean") {
      return rawValue === "true"
        ? (config.booleanLabels?.["true"] ?? "Active")
        : (config.booleanLabels?.["false"] ?? "Inactive");
    }
    return (
      config?.options?.find((o) => o.value === rawValue)?.label ?? rawValue
    );
  };

  const fmtDate = (v: string) => {
    const d = new Date(v);
    return isNaN(d.getTime()) ? v : d.toLocaleDateString();
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2" type="button">
            <SlidersHorizontal className="h-4 w-4" />
            {t("common.filters")}
            {activeCount > 0 && (
              <Badge className="ml-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs">
                {activeCount}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-80 p-4" align="start">
          <div className="flex items-center justify-between mb-4">
            <span className="font-semibold text-sm">{t("common.filters")}</span>
            {activeCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground h-auto p-0"
                onClick={handleClearAll}
              >
                {t("common.clearAll")}
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-4">
            {filters.map((filter) => {
              const op = filter.operator ?? "$eq";
              const multiOp = filter.multiOperator ?? "$in";
              const dateFromOp = filter.dateFromOperator ?? "$gte";
              const dateToOp = filter.dateToOperator ?? "$lte";

              return (
                <div key={filter.key} className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">
                    {filter.label}
                  </Label>

                  {/* ─── select ───────────────────────────── */}
                  {filter.type === "select" && (
                    <Select
                      value={
                        activeFilters[filter.key]
                          ? getRawValue(activeFilters[filter.key])
                          : ALL_OPTION_VALUE
                      }
                      onValueChange={(val) =>
                        onFilterChange(
                          filter.key,
                          val !== ALL_OPTION_VALUE ? `${op}:${val}` : undefined,
                        )
                      }
                    >
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue
                          placeholder={t("common.allLabel", {
                            label: filter.label,
                          })}
                          children={
                            activeFilters[filter.key]
                              ? getDisplayLabel(
                                  filter,
                                  getRawValue(activeFilters[filter.key]),
                                )
                              : t("common.allLabel", { label: filter.label })
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_OPTION_VALUE}>
                          {t("common.allLabel", { label: filter.label })}
                        </SelectItem>
                        {filter.options?.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}

                  {/* ─── multi-select ─────────────────────── */}
                  {filter.type === "multi-select" && (
                    <div className="flex flex-col gap-2">
                      {filter.options?.map((opt) => {
                        const selected = getMultiValues(filter.key).includes(
                          opt.value,
                        );
                        return (
                          <div
                            key={opt.value}
                            className="flex items-center gap-2"
                          >
                            <Checkbox
                              id={`${filter.key}-${opt.value}`}
                              checked={selected}
                              onCheckedChange={() =>
                                toggleMultiValue(filter.key, opt.value, multiOp)
                              }
                            />
                            <label
                              htmlFor={`${filter.key}-${opt.value}`}
                              className="text-sm cursor-pointer"
                            >
                              {opt.label}
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* ─── text ─────────────────────────────── */}
                  {filter.type === "text" && (
                    <Input
                      className="h-8 text-sm"
                      placeholder={`Search ${filter.label}...`}
                      value={
                        enableDebounce
                          ? (textInputs[filter.key] ?? "")
                          : activeFilters[filter.key]
                            ? getRawValue(activeFilters[filter.key])
                            : ""
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (enableDebounce) {
                          setTextInputs((prev) => ({
                            ...prev,
                            [filter.key]: val,
                          }));
                        } else {
                          onFilterChange(
                            filter.key,
                            val ? `${op}:${val}` : undefined,
                          );
                        }
                      }}
                    />
                  )}

                  {/* ─── date-range (two separate keys) ──────*/}
                  {filter.type === "date-range" &&
                    !filter.useBtw &&
                    (() => {
                      const fromKey = `${filter.key}_gte`;
                      const toKey = `${filter.key}_lte`;
                      const fromVal = dateValues[fromKey] ?? "";
                      const toVal = dateValues[toKey] ?? "";
                      const isInvalid = fromVal && toVal && fromVal > toVal;

                      return (
                        <div className="flex flex-col gap-2">
                          <div className="flex gap-2">
                            <div className="flex flex-col gap-1.5 flex-1">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium">
                                  {t("common.from")}
                                </span>
                                {fromVal && (
                                  <span className="text-xs text-muted-foreground">
                                    {new Date(fromVal).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                              <Input
                                type="date"
                                className={`h-8 text-sm ${
                                  isInvalid
                                    ? "border-red-500 focus-visible:ring-red-500"
                                    : ""
                                }`}
                                value={fromVal}
                                onChange={(e) => {
                                  const next = e.target.value;
                                  setDateValues((prev) => ({
                                    ...prev,
                                    [fromKey]: next,
                                  }));
                                  if (next && toVal && next <= toVal) {
                                    onFilterChange(
                                      fromKey,
                                      next
                                        ? `${dateFromOp}:${next}`
                                        : undefined,
                                    );
                                  } else if (!toVal || next <= toVal) {
                                    onFilterChange(
                                      fromKey,
                                      next
                                        ? `${dateFromOp}:${next}`
                                        : undefined,
                                    );
                                  }
                                }}
                              />
                            </div>
                            <div className="flex flex-col gap-1.5 flex-1">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium">
                                  {t("common.to")}
                                </span>
                                {toVal && (
                                  <span className="text-xs text-muted-foreground">
                                    {new Date(toVal).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                              <Input
                                type="date"
                                className={`h-8 text-sm ${
                                  isInvalid
                                    ? "border-red-500 focus-visible:ring-red-500"
                                    : ""
                                }`}
                                value={toVal}
                                disabled={!fromVal}
                                onChange={(e) => {
                                  const next = e.target.value;
                                  setDateValues((prev) => ({
                                    ...prev,
                                    [toKey]: next,
                                  }));
                                  if (!next || next >= fromVal) {
                                    onFilterChange(
                                      toKey,
                                      next ? `${dateToOp}:${next}` : undefined,
                                    );
                                  }
                                }}
                              />
                            </div>
                          </div>
                          {isInvalid && (
                            <span className="text-xs text-red-500 font-medium">
                              End date must be after start date
                            </span>
                          )}
                        </div>
                      );
                    })()}

                  {/* ─── date-range ($btw single key) ─────── */}
                  {filter.type === "date-range" &&
                    filter.useBtw &&
                    (() => {
                      const fromKey = `${filter.key}_from`;
                      const toKey = `${filter.key}_to`;
                      const fromVal = dateValues[fromKey] ?? "";
                      const toVal = dateValues[toKey] ?? "";
                      const isInvalid = fromVal && toVal && fromVal > toVal;

                      return (
                        <div className="flex flex-col gap-2">
                          <div className="flex gap-2">
                            <div className="flex flex-col gap-1.5 flex-1">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium">
                                  {t("common.from")}
                                </span>
                                {fromVal && (
                                  <span className="text-xs text-muted-foreground">
                                    {new Date(fromVal).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                              <Input
                                type="date"
                                className={`h-8 text-sm ${
                                  isInvalid
                                    ? "border-red-500 focus-visible:ring-red-500"
                                    : ""
                                }`}
                                value={fromVal}
                                onChange={(e) => {
                                  const next = e.target.value;
                                  setDateValues((prev) => ({
                                    ...prev,
                                    [fromKey]: next,
                                  }));
                                  const val = buildBtwValue(
                                    next,
                                    toVal,
                                    dateFromOp,
                                    dateToOp,
                                  );
                                  if (!next || !toVal || next <= toVal) {
                                    onFilterChange(filter.key, val);
                                  }
                                }}
                              />
                            </div>
                            <div className="flex flex-col gap-1.5 flex-1">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium">
                                  {t("common.to")}
                                </span>
                                {toVal && (
                                  <span className="text-xs text-muted-foreground">
                                    {new Date(toVal).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                              <Input
                                type="date"
                                className={`h-8 text-sm ${
                                  isInvalid
                                    ? "border-red-500 focus-visible:ring-red-500"
                                    : ""
                                }`}
                                value={toVal}
                                disabled={!fromVal}
                                onChange={(e) => {
                                  const next = e.target.value;
                                  setDateValues((prev) => ({
                                    ...prev,
                                    [toKey]: next,
                                  }));
                                  const val = buildBtwValue(
                                    fromVal,
                                    next,
                                    dateFromOp,
                                    dateToOp,
                                  );
                                  if (!next || next >= fromVal) {
                                    onFilterChange(filter.key, val);
                                  }
                                }}
                              />
                            </div>
                          </div>
                          {isInvalid && (
                            <span className="text-xs text-red-500 font-medium">
                              End date must be after start date
                            </span>
                          )}
                        </div>
                      );
                    })()}

                  {/* ─── number-range ─────────────────────── */}
                  {filter.type === "number-range" &&
                    (() => {
                      const minKey = `${filter.key}_min`;
                      const maxKey = `${filter.key}_max`;
                      const minVal = numberValues[minKey] ?? "";
                      const maxVal = numberValues[maxKey] ?? "";
                      const numFromOp = filter.dateFromOperator ?? "$gte";
                      const numToOp = filter.dateToOperator ?? "$lte";
                      const isInvalid =
                        minVal && maxVal && Number(minVal) > Number(maxVal);

                      return (
                        <div className="flex flex-col gap-2">
                          <div className="flex gap-2">
                            <div className="flex flex-col gap-1.5 flex-1">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium">Min</span>
                                {minVal && (
                                  <span className="text-xs text-muted-foreground">
                                    {minVal}
                                  </span>
                                )}
                              </div>
                              <Input
                                type="number"
                                className={`h-8 text-sm ${
                                  isInvalid
                                    ? "border-red-500 focus-visible:ring-red-500"
                                    : ""
                                }`}
                                placeholder="0"
                                value={minVal}
                                onChange={(e) => {
                                  const next = e.target.value;
                                  setNumberValues((prev) => ({
                                    ...prev,
                                    [minKey]: next,
                                  }));
                                  const val = buildBtwValue(
                                    next,
                                    maxVal,
                                    numFromOp,
                                    numToOp,
                                  );
                                  if (
                                    !next ||
                                    !maxVal ||
                                    Number(next) <= Number(maxVal)
                                  ) {
                                    onFilterChange(filter.key, val);
                                  }
                                }}
                              />
                            </div>
                            <div className="flex flex-col gap-1.5 flex-1">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium">Max</span>
                                {maxVal && (
                                  <span className="text-xs text-muted-foreground">
                                    {maxVal}
                                  </span>
                                )}
                              </div>
                              <Input
                                type="number"
                                className={`h-8 text-sm ${
                                  isInvalid
                                    ? "border-red-500 focus-visible:ring-red-500"
                                    : ""
                                }`}
                                placeholder="999999"
                                value={maxVal}
                                disabled={!minVal}
                                onChange={(e) => {
                                  const next = e.target.value;
                                  setNumberValues((prev) => ({
                                    ...prev,
                                    [maxKey]: next,
                                  }));
                                  const val = buildBtwValue(
                                    minVal,
                                    next,
                                    numFromOp,
                                    numToOp,
                                  );
                                  if (!next || Number(next) >= Number(minVal)) {
                                    onFilterChange(filter.key, val);
                                  }
                                }}
                              />
                            </div>
                          </div>
                          {isInvalid && (
                            <span className="text-xs text-red-500 font-medium">
                              Max value must be greater than min value
                            </span>
                          )}
                        </div>
                      );
                    })()}

                  {/* ─── boolean ──────────────────────────── */}
                  {filter.type === "boolean" && (
                    <Select
                      value={
                        activeFilters[filter.key]
                          ? getRawValue(activeFilters[filter.key])
                          : ALL_OPTION_VALUE
                      }
                      onValueChange={(val) =>
                        onFilterChange(
                          filter.key,
                          val !== ALL_OPTION_VALUE ? `${op}:${val}` : undefined,
                        )
                      }
                    >
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue
                          placeholder="Any"
                          children={
                            activeFilters[filter.key]
                              ? getRawValue(activeFilters[filter.key]) ===
                                "true"
                                ? (filter.booleanLabels?.["true"] ?? "Active")
                                : (filter.booleanLabels?.["false"] ??
                                  "Inactive")
                              : "Any"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_OPTION_VALUE}>
                          {t("common.any")}
                        </SelectItem>
                        <SelectItem value="true">
                          {filter.booleanLabels?.["true"] ?? "Active"}
                        </SelectItem>
                        <SelectItem value="false">
                          {filter.booleanLabels?.["false"] ?? "Inactive"}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>

      {/* ─── Outside Reset button ─────────────────────────── */}
      {activeCount > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="gap-1 text-muted-foreground text-xs"
          onClick={handleReset}
          type="button"
        >
          <X className="h-3 w-3" />
          {t("common.reset")}
        </Button>
      )}

      {/* ─── Active filter badges ─────────────────────────── */}
      {Object.entries(activeFilters).map(([key, value]) => {
        const baseKey = key.replace(/_gte$|_lte$/, "");
        const config = filters.find((f) => f.key === baseKey);
        const rawValue = getRawValue(value);
        const opPrefix = getOperatorPrefix(value);

        // ─── $btw badge ───────────────────────────────────
        if (opPrefix === "$btw") {
          const [from, to] = rawValue.split(",");
          return (
            <Badge
              key={key}
              variant="secondary"
              className="gap-1 pr-1 text-xs font-normal"
            >
              <span className="text-muted-foreground">
                {config?.label ?? baseKey}:
              </span>{" "}
              {fmtDate(from)} → {fmtDate(to)}
              <button
                onClick={() => {
                  // also clear local date/number state for this filter
                  setDateValues((prev) => {
                    const next = { ...prev };
                    delete next[`${key}_from`];
                    delete next[`${key}_to`];
                    return next;
                  });
                  setNumberValues((prev) => {
                    const next = { ...prev };
                    delete next[`${key}_min`];
                    delete next[`${key}_max`];
                    return next;
                  });
                  onFilterChange(key, undefined);
                }}
                className="ml-1 rounded-full hover:bg-muted p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          );
        }

        // ─── multi-value badge ($in) ───────────────────────
        if (rawValue.includes(",")) {
          return rawValue.split(",").map((v) => {
            const label =
              config?.options?.find((o) => o.value === v)?.label ?? v;
            return (
              <Badge
                key={`${key}-${v}`}
                variant="secondary"
                className="gap-1 pr-1 text-xs font-normal"
              >
                <span className="text-muted-foreground">
                  {config?.label ?? baseKey}:
                </span>{" "}
                {label}
                <button
                  onClick={() =>
                    toggleMultiValue(key, v, config?.multiOperator ?? "$in")
                  }
                  className="ml-1 rounded-full hover:bg-muted p-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            );
          });
        }

        // ─── single value badge ───────────────────────────
        const operator =
          opPrefix === "$gte" || opPrefix === "$gt"
            ? "from"
            : opPrefix === "$lte" || opPrefix === "$lt"
              ? "to"
              : null;

        const displayLabel = getDisplayLabel(config, rawValue);

        return (
          <Badge
            key={key}
            variant="secondary"
            className="gap-1 pr-1 text-xs font-normal"
          >
            <span className="text-muted-foreground">
              {config?.label ?? baseKey}
              {operator ? ` ${operator}` : ""}:
            </span>{" "}
            {displayLabel}
            <button
              onClick={() => {
                setDateValues((prev) => {
                  const next = { ...prev };
                  delete next[key];
                  return next;
                });
                setNumberValues((prev) => {
                  const next = { ...prev };
                  delete next[`${key}_min`];
                  delete next[`${key}_max`];
                  return next;
                });
                clearTextInput(key);
                onFilterChange(key, undefined);
              }}
              className="ml-1 rounded-full hover:bg-muted p-0.5"
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        );
      })}
    </div>
  );
}
