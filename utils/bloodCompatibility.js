/**
 * Blood Compatibility Matrix & Smart Matching Helper
 */

// Red Blood Cells / Whole Blood Compatibility Matrix
// Key = Recipient Blood Group, Value = Array of Compatible Donor Blood Groups
const RBC_COMPATIBILITY = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'], // Universal Recipient
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-'] // Universal Donor
};

// Fresh Frozen Plasma (FFP) Compatibility Matrix (Inverse of RBC)
// Key = Recipient Blood Group, Value = Array of Compatible Donor Blood Groups
const PLASMA_COMPATIBILITY = {
  'O': ['O', 'A', 'B', 'AB'],
  'O+': ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'],
  'O-': ['O-', 'A-', 'B-', 'AB-', 'O+', 'A+', 'B+', 'AB+'],
  'A+': ['A+', 'AB+', 'A-', 'AB-'],
  'A-': ['A-', 'AB-', 'A+', 'AB+'],
  'B+': ['B+', 'AB+', 'B-', 'AB-'],
  'B-': ['B-', 'AB-', 'B+', 'AB+'],
  'AB+': ['AB+', 'AB-'], // AB is universal plasma donor
  'AB-': ['AB-', 'AB+']
};

// Platelet Compatibility Matrix
const PLATELET_COMPATIBILITY = {
  'A+': ['A+', 'A-', 'AB+', 'AB-', 'O+', 'O-'],
  'A-': ['A-', 'AB-', 'O-'],
  'B+': ['B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  'B-': ['B-', 'AB-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'B+', 'O+'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-']
};

/**
 * Get compatible donor blood groups for a given recipient and component type
 */
function getCompatibleDonorGroups(recipientBloodGroup, componentType = 'Whole Blood') {
  if (componentType.includes('Plasma')) {
    return PLASMA_COMPATIBILITY[recipientBloodGroup] || [recipientBloodGroup];
  }
  if (componentType.includes('Platelet')) {
    return PLATELET_COMPATIBILITY[recipientBloodGroup] || [recipientBloodGroup];
  }
  return RBC_COMPATIBILITY[recipientBloodGroup] || [recipientBloodGroup];
}

/**
 * Check if donor can donate to recipient
 */
function isCompatible(donorBloodGroup, recipientBloodGroup, componentType = 'Whole Blood') {
  const compatibleDonors = getCompatibleDonorGroups(recipientBloodGroup, componentType);
  return compatibleDonors.includes(donorBloodGroup);
}

/**
 * Calculate distance in km between two lat/lng coordinates (Haversine formula)
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10; // Round to 1 decimal
}

module.exports = {
  RBC_COMPATIBILITY,
  PLASMA_COMPATIBILITY,
  PLATELET_COMPATIBILITY,
  getCompatibleDonorGroups,
  isCompatible,
  calculateDistance
};
