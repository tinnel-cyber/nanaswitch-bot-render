export type PlrMediaProvider = 'none' | 's3' | 'r2' | 'youtube' | 'vimeo' | 'external';
export type PlrPricingModel = 'lifetime' | 'subscription' | 'free' | 'gift';
export type PlrBillingInterval = 'day' | 'week' | 'month' | 'year' | null;

export interface PlrContentBlock {
  type: 'heading' | 'text' | 'image' | 'callout' | 'list';
  text?: string;
  url?: string;
  caption?: string;
  items?: string[];
}

export interface PlrAttachment {
  title: string;
  url: string;
  type?: 'pdf' | 'image' | 'file';
  size?: string;
}

export interface PlrPlayerLesson {
  id: string;
  module_id: string;
  title: string;
  position: number;
  media_provider: PlrMediaProvider;
  is_free_preview: boolean;
  drip_delay_days: number;
  unlock_at: string | null;
  unlocked: boolean;
  completed: boolean;
  content_blocks: PlrContentBlock[];
  attachments: PlrAttachment[];
}

export interface PlrPlayerModule {
  id: string;
  title: string;
  description?: string | null;
  position: number;
  is_active: boolean;
  drip_delay_days: number;
  lessons: PlrPlayerLesson[];
}

export interface PlrCourseSummary {
  id: string;
  tenant_id: string;
  title: string;
  description?: string | null;
  thumbnail_url?: string | null;
  logo_url?: string | null;
  branding?: Record<string, any>;
  pricing_model: PlrPricingModel;
  billing_interval?: PlrBillingInterval;
  price: number;
  certificate_enabled: boolean;
  is_published?: boolean;
  active_modules_count?: number;
}

export interface PlrCertificate {
  certificate_number: string;
  student_name: string;
  course_title: string;
  store_name?: string | null;
  issued_at: string;
}

export interface PlrComment {
  id: string;
  lesson_id: string;
  author_name: string;
  author_role: 'student' | 'instructor';
  body: string;
  created_at: string;
}

export interface PlrPlayerPayload {
  success: boolean;
  course: PlrCourseSummary;
  is_manager: boolean;
  enrollment: {
    id: string;
    status: string;
    enrolled_at: string;
    expires_at?: string | null;
    pricing_model: PlrPricingModel;
    is_expired: boolean;
    is_valid: boolean;
    student_name?: string;
  } | null;
  progress: {
    completed: number;
    total: number;
    percent: number;
  };
  modules: PlrPlayerModule[];
  comments: PlrComment[];
  certificate: PlrCertificate | null;
  cloudfront_signing_active: boolean;
}

export interface PlrPack {
  id: string;
  author_tenant_id: string;
  slug: string;
  title: string;
  description?: string | null;
  cover_url?: string | null;
  price: number;
  currency: string;
  distribution_mode: 'license' | 'share_link' | 'both';
  allow_updates: boolean;
  version: number;
  status: 'draft' | 'published' | 'archived';
}

export interface PlrPackInstall {
  id: string;
  pack_id: string;
  installed_version: number;
  created_at: string;
  update_available: boolean;
  pack?: {
    title: string;
    version: number;
    allow_updates: boolean;
    cover_url?: string | null;
  };
}

export interface PlrManagedLesson {
  id: string;
  module_id: string;
  course_id: string;
  title: string;
  position: number;
  media_provider: PlrMediaProvider;
  media_ref?: string | null;
  is_free_preview: boolean;
  drip_delay_days: number;
  is_customized: boolean;
  content_blocks?: PlrContentBlock[];
  attachments?: PlrAttachment[];
}

export interface PlrManagedModule {
  id: string;
  course_id: string;
  title: string;
  description?: string | null;
  position: number;
  is_active: boolean;
  drip_delay_days: number;
  lessons: PlrManagedLesson[];
}

export interface PlrManagedCourse extends PlrCourseSummary {
  install_id?: string | null;
  modules: PlrManagedModule[];
}
