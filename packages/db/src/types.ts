// JSON shapes returned by the API (dates are ISO strings). Type-only: safe to import from frontends.

export type TestimonialStatus = "pending" | "approved" | "rejected";
export type CrmSyncStatus = "pending" | "synced" | "failed" | "skipped";

export interface PublicTestimonial {
  id: string;
  authorName: string;
  authorRole: string | null;
  company: string | null;
  avatarUrl: string | null;
  message: string;
  rating: number;
  featured: boolean;
  createdAt: string;
}

export interface MyTestimonial extends PublicTestimonial {
  status: TestimonialStatus;
  reviewedAt: string | null;
}

export interface AdminTestimonial extends MyTestimonial {
  userId: string | null;
  authorEmail: string;
  reviewedBy: string | null;
  zohoId: string | null;
  crmSyncStatus: CrmSyncStatus;
  crmSyncError: string | null;
  updatedAt: string;
}

export interface TestimonialStats {
  counts: Record<TestimonialStatus, number>;
  total: number;
  averageRating: number | null;
  featured: number;
}

export interface SubmitTestimonialInput {
  authorName: string;
  authorEmail?: string;
  authorRole?: string;
  company?: string;
  avatarUrl?: string;
  message: string;
  rating: number;
}
