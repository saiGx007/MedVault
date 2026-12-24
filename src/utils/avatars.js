export const AUTH_PANEL_IMAGE = '/src/assets/images/auth_clinical_panel_1797839554797.jpg';

const AVATAR_BY_EMAIL = {
  'dr.smith@medvault.com': '/src/assets/images/doctor_avatar_smith_1797839554847.jpg',
  'dr.mehta@medvault.com': '/src/assets/images/doctor_avatar_mehta_1797839554874.jpg',
  'patient@medvault.com': '/src/assets/images/patient_avatar_arjun_1797839556520.jpg',
};

export function getAvatarUrl(email) {
  if (!email) return null;
  return AVATAR_BY_EMAIL[String(email).toLowerCase()] || null;
}

export function getInitials(name) {
  if (!name) return 'MV';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
