export interface FinanceMember {
  id: string;
  name: string;
  role: string;
  image_url: string;
  created_at: string;
}

export const FINANCE_MANAGEMENT_KEY = "school_finance_management";

export function parseFinanceMembers(raw?: string | null): FinanceMember[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FinanceMember =>
        Boolean(
          item &&
            typeof item.id === "string" &&
            typeof item.name === "string" &&
            typeof item.role === "string" &&
            typeof item.image_url === "string"
        )
    );
  } catch {
    return [];
  }
}
