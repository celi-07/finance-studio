import { createContext } from "react";

/** Entries saved a moment ago, so their rows can land into place. */
export const FreshEntries = createContext<ReadonlySet<string>>(new Set());
