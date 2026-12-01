import { Badge } from "../components/ui/badge";

/** t4 fork: every T4-only setting or feature shows this badge so its origin is obvious. */
export function T4Badge() {
  return (
    <Badge variant="t4" size="sm" title="T4">
      T4
    </Badge>
  );
}
