export type ArtworkApprovalStatus = "intake" | "metadata-review" | "approved" | "rejected" | "archived";

export type ArtworkDerivative = {
  purpose: "thumbnail" | "card" | "gallery" | "detail" | "social";
  url: string;
  width: number;
  height: number;
  format: "avif" | "webp" | "jpeg" | "png";
};

export type ArtworkAvailability = {
  status: "available" | "unavailable" | "not-for-sale";
  note?: string;
};

export type ArtworkAward = {
  title: string;
  organization?: string;
  year?: string;
};

export type ArtworkCreationMilestone = {
  label: string;
  date?: string;
};

/**
 * Optional artist-approved facts for future editorial presentation. Omitting
 * this object remains the canonical "not supplied" state; callers must never
 * infer or display values that are absent.
 */
export type ArtworkEditorialMetadata = {
  inspiration?: string;
  collections?: string[];
  seasonalCategories?: string[];
  featured?: boolean;
  awards?: ArtworkAward[];
  availability?: ArtworkAvailability;
  framingRecommendations?: string;
  printAvailability?: ArtworkAvailability;
  creationTimeline?: ArtworkCreationMilestone[];
};

export type RawArtworkRecord = {
  artworkId: string;
  title: string;
  slug: string;
  sourceFilename: string;
  sourceChecksumSha256?: string;
  originalStorageLocation: string;
  publicImageUrl: string;
  publicImageWidth: number;
  publicImageHeight: number;
  derivatives: ArtworkDerivative[];
  altText: string;
  description: string;
  tags: string[];
  category: string;
  orientation: "portrait" | "square" | "landscape";
  medium: string;
  year: string;
  dimensions: string;
  dominantColors?: string[];
  editorialMetadata?: ArtworkEditorialMetadata;
  intendedProductTypes: string[];
  linkedShopifyProductHandles: string[];
  linkedEtsyListingIds: string[];
  listingBridgeDraftId?: string;
  approvalStatus: ArtworkApprovalStatus;
  createdAt: string;
  updatedAt: string;
  provenanceNote: string;
  rightsUsageApproved: boolean;
};
