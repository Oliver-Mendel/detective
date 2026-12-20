import type {
  ArtifactDeliveryRecord,
  EmailRecord,
  PlayerRole,
  TargetRole,
} from "./types";

export function isTargetVisibleToPlayer(
  targetRole: TargetRole,
  isShared: boolean,
  playerRole: PlayerRole
): boolean {
  if (isShared) return true;
  if (targetRole === "both") return true;
  return targetRole === playerRole;
}

export function filterEmailsForPlayer(
  emails: EmailRecord[],
  playerRole: PlayerRole
): EmailRecord[] {
  return emails.filter((email) => {
    if (email.status !== "sent") return false;
    if (email.author_role === playerRole) return true;
    const recipient = email.recipient;
    if (!recipient) return false;
    return isTargetVisibleToPlayer(recipient.target_role, recipient.is_shared, playerRole);
  });
}

export function filterDeliveriesForPlayer(
  deliveries: ArtifactDeliveryRecord[],
  playerRole: PlayerRole
): ArtifactDeliveryRecord[] {
  return deliveries.filter((delivery) =>
    isTargetVisibleToPlayer(delivery.target_role, delivery.is_shared, playerRole)
  );
}

export function isEmailUnreadForPlayer(email: EmailRecord, playerRole: PlayerRole): boolean {
  if (email.author_role === playerRole) return false;
  if (!email.recipient) return false;
  return playerRole === "player_a" ? !email.recipient.is_read_a : !email.recipient.is_read_b;
}

export function isDeliveryUnboxedForPlayer(
  delivery: ArtifactDeliveryRecord,
  playerRole: PlayerRole
): boolean {
  return playerRole === "player_a" ? delivery.is_unboxed_a : delivery.is_unboxed_b;
}
