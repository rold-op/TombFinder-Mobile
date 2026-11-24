export type ThemeMode = 'dark' | 'light' | 'system';

export interface DeceasedRecord {
  id: number;
  full_name: string;
  prefix?: string;
  first_name?: string;
  surname?: string;
  middle_initial?: string;
  suffix?: string;
  birth_date: string;
  death_date: string;
  cemetery_name: string;
  latitude: number;
  longitude: number;
  tombstone_image_url: string;
  epitaph: string;
  ocr_confidence: number;
  verified_by: string;
  status: 'Verified & Published' | 'Pending Verification' | 'Archived';
  created_at: string;
}

export interface CemeteryPlot {
  id?: number;
  status: 'Occupied' | 'Recently Buried' | 'Reserved' | 'Available';
  occupant_name: string;
  lifespan: string;
  record_id?: number;
  latitude: number;
  longitude: number;
  elevation_m: number;
  tombstone_image_url?: string;
}

export interface OCRBoundingBox {
  id: string;
  label: string;
  text: string;
  confidence: number;
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface OCRAnalysisResult {
  id?: number;
  raw_extracted_text: string;
  confidence_score: number;
  angle_classification: string;
  ocr_engine: string;
  suggested_name: string;
  suggested_birth_date: string;
  suggested_death_date: string;
  suggested_epitaph: string;
  bounding_boxes: OCRBoundingBox[];
  cemetery_name?: string;
  latitude?: number;
  longitude?: number;
  captured_by?: string;
  image_data_url?: string;
}

export interface OfflineScan {
  id: string;
  timestamp: number;
  imageDataUrl: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  cemeteryName: string;
  notes?: string;
  status: 'pending' | 'uploading' | 'failed' | 'uploaded';
  error?: string;
}

export type AppMode = 'public' | 'staff';
export type TabType = 'search' | 'favorites' | 'map' | 'scan' | 'queue';
