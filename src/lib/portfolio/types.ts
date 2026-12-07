export type ArtworkOrientation = "portrait" | "square" | "landscape";
export type ArtworkApprovalStatus = "temporary" | "approved";
export type ArtworkSource = "mock-placeholder" | "approved-local";

export type Artwork = {
  title: string;
  slug: string;
  alt: string;
  image: string | null;
  orientation: ArtworkOrientation;
  medium: string;
  year: string;
  dimensions: string;
  category: string;
  description: string;
  provenanceNote: string;
  approvalStatus: ArtworkApprovalStatus;
  source: ArtworkSource;
};

export type ApprovedArtwork = Artwork & {
  approvalStatus: "approved";
  source: "approved-local";
  image: string;
};
