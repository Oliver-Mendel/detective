export type UserRole = "player_a" | "player_b" | "admin";
export type PlayerRole = "player_a" | "player_b";
export type TargetRole = "player_a" | "player_b" | "both";
export type EmailStatus = "draft" | "sent";
export type EmailDirection = "npc_to_player" | "player_to_npc";
export type DeliveryStatus = "in_transit" | "delivered";

export interface EmailAttachment {
  name: string;
  url: string;
  type?: string;
}

export interface SessionInfo {
  id: string;
  title: string;
  player_a_name: string;
  player_b_name: string;
  created_at: string;
}

export interface SessionWithHashes extends SessionInfo {
  pin_player_a_hash: string;
  pin_player_b_hash: string;
  pin_admin_hash: string;
}

export interface EmailRecipient {
  email_id: string;
  target_role: TargetRole;
  is_read_a: boolean;
  is_read_b: boolean;
  is_shared: boolean;
}

export interface EmailRecord {
  id: string;
  session_id: string;
  thread_id: string;
  status: EmailStatus;
  direction: EmailDirection;
  sender_name: string;
  sender_address: string;
  recipient_address: string;
  subject: string;
  body: string;
  attachments: EmailAttachment[];
  author_role: UserRole;
  created_at: string;
  sent_at: string | null;
  recipient?: EmailRecipient | null;
}

export interface HotspotRecord {
  id: string;
  artifact_id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  clue_text: string;
  requires_uv: boolean;
  created_at?: string;
}

export interface ArtifactRecord {
  id: string;
  session_id: string;
  name: string;
  description: string;
  model_url: string;
  supports_uv_light: boolean;
  created_at: string;
  hotspots: HotspotRecord[];
  deliveries?: ArtifactDeliveryRecord[];
}

export interface ArtifactDeliveryRecord {
  id: string;
  artifact_id: string;
  target_role: TargetRole;
  status: DeliveryStatus;
  tracking_label: string;
  is_unboxed_a: boolean;
  is_unboxed_b: boolean;
  is_shared: boolean;
  sent_at: string;
  artifact?: ArtifactRecord;
}

export interface NoteRecord {
  id: string;
  session_id: string;
  author_role: UserRole;
  content: string;
  pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthPayload {
  role: UserRole;
  sessionId: string;
  exp: number;
}
