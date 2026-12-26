export type DeviceCategoryProfile =
  | "COMPUTER"
  | "MONITOR"
  | "PRINTER"
  | "NETWORK"
  | "OTHER";

export interface CategorySpecField {
  key: "screenSize" | "resolution" | "displayType" | "printerType" | "printingTechnology" | "connectivity" | "deviceType" | "ports";
  label: string;
  placeholder: string;
}

export function resolveCategorySpecProfile(
  categoryCode?: string | null,
  categoryName?: string | null,
): DeviceCategoryProfile {
  const token = `${categoryCode ?? ""} ${categoryName ?? ""}`.toLowerCase();
  if (/monitor|display|screen/.test(token)) {
    return "MONITOR";
  }
  if (/printer|scanner|copier|mfp/.test(token)) {
    return "PRINTER";
  }
  if (/network|router|switch|firewall|access\s*point|\bap\b/.test(token)) {
    return "NETWORK";
  }
  if (/laptop|desktop|computer|workstation|server|\bpc\b|notebook/.test(token)) {
    return "COMPUTER";
  }
  return "OTHER";
}

export const CATEGORY_EXTRA_FIELDS: Record<
  Exclude<DeviceCategoryProfile, "COMPUTER" | "OTHER">,
  readonly CategorySpecField[]
> = {
  MONITOR: [
    { key: "screenSize", label: "Screen Size", placeholder: 'e.g. 27"' },
    { key: "resolution", label: "Resolution", placeholder: "e.g. 2560 × 1440 (QHD)" },
    { key: "displayType", label: "Display Type", placeholder: "e.g. IPS / OLED / VA" },
  ],
  PRINTER: [
    { key: "printerType", label: "Printer Type", placeholder: "e.g. Multifunction / Desktop" },
    { key: "printingTechnology", label: "Printing Technology", placeholder: "e.g. Laser / Inkjet" },
    { key: "connectivity", label: "Connectivity", placeholder: "e.g. USB, Ethernet, Wi-Fi" },
  ],
  NETWORK: [
    { key: "deviceType", label: "Device Type", placeholder: "e.g. Managed Switch / Router" },
    { key: "ports", label: "Ports", placeholder: "e.g. 24 × 1GbE + 4 × SFP+" },
    { key: "connectivity", label: "Connectivity", placeholder: "e.g. Fiber / PoE+ / Wi-Fi 6" },
  ],
};

export function composeOtherSpecs(
  profile: DeviceCategoryProfile,
  extraFields: Partial<Record<CategorySpecField["key"], string>>,
  freeformOtherSpecs: string,
): string | undefined {
  const parts: string[] = [];
  if (profile !== "COMPUTER" && profile !== "OTHER") {
    for (const field of CATEGORY_EXTRA_FIELDS[profile]) {
      const value = extraFields[field.key]?.trim();
      if (value) {
        parts.push(`${field.label}: ${value}`);
      }
    }
  }
  const cleanFreeform = freeformOtherSpecs.trim();
  if (cleanFreeform) {
    parts.push(cleanFreeform);
  }
  return parts.length > 0 ? parts.join(" | ") : undefined;
}

