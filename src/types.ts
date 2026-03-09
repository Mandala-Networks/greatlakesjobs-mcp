export interface JobForMap {
  _id: string;
  title: string;
  description: string;
  licenseTypeRequired: string;
  city?: string;
  zipCode?: string;
  payRange?: string;
  urgency?: "low" | "medium" | "high";
  mapLat: number;
  mapLng: number;
  companyName: string;
  createdAt: number;
}

export interface MarketOverview {
  totalActiveJobs: number;
  byLicenseType: Record<string, number>;
  byCity: Record<string, number>;
  byUrgency: Record<string, number>;
}
