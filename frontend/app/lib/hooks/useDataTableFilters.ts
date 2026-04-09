import { useState } from "react";

export function useDataTableFilters() {
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>(
    {},
  );

  const handleFilterChange = (key: string, value: string | undefined) => {
    setActiveFilters((prev) => {
      const next = { ...prev };
      if (!value) delete next[key];
      else next[key] = value;
      return next;
    });
  };

  const handleClearAll = () => setActiveFilters({});

  return {
    activeFilters,
    handleFilterChange,
    handleClearAll,
  };
}
