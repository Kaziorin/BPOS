import { Store, type LucideIcon } from "lucide-react";

export interface SiteConfig {
  /** Full product name — shown in the expanded sidebar, login page, browser tab. */
  name: string;
  /** Short form — shown in the collapsed sidebar and as the avatar fallback. */
  shortName: string;
  description: string;
  supportPhone: string;
  logoIcon: LucideIcon;
  developerName: string;
  developerUrl: string;
}

/**
 * Single source of truth for branding. Change the name/logo here and it
 * updates everywhere (sidebar, login page, browser tab, footer).
 */
export const siteConfig: SiteConfig = {
  name: "SalePay",
  shortName: "SP",
  description: "Offline-first multi-tenant POS, ERP & CRM platform",
  supportPhone: "+880 1700-000000",
  logoIcon: Store,
  developerName: "Blue Oceans Technologies Limited",
  developerUrl: "https://blueoceanstech.com/",
};
