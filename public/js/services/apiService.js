/**
 * API Service wrapper for all backend REST endpoints
 */
app.factory('ApiService', ['$http', function ($http) {
  var baseUrl = '/api';

  return {
    // Auth endpoints
    login: function (credentials) {
      return $http.post(baseUrl + '/auth/login', credentials);
    },
    register: function (userData) {
      return $http.post(baseUrl + '/auth/register', userData);
    },
    getMe: function () {
      return $http.get(baseUrl + '/auth/me');
    },
    updateProfile: function (data) {
      return $http.put(baseUrl + '/auth/profile', data);
    },
    changePassword: function (passwords) {
      return $http.put(baseUrl + '/auth/change-password', passwords);
    },

    // Donors endpoints
    getDonors: function (params) {
      return $http.get(baseUrl + '/donors', { params: params });
    },
    getDonorById: function (id) {
      return $http.get(baseUrl + '/donors/' + id);
    },
    toggleAvailability: function (available) {
      return $http.patch(baseUrl + '/donors/availability', { availableToDonate: available });
    },
    checkEligibility: function (data) {
      return $http.post(baseUrl + '/donors/eligibility-check', data);
    },
    getMyDonations: function () {
      return $http.get(baseUrl + '/donors/my/donations');
    },
    getRelevantRequests: function () {
      return $http.get(baseUrl + '/donors/my/relevant-requests');
    },
    getCertificate: function (certId) {
      return $http.get(baseUrl + '/donors/certificate/' + certId);
    },
    getLeaderboard: function () {
      return $http.get(baseUrl + '/donors/leaderboard');
    },

    // Blood Requests & Emergency SOS
    createRequest: function (data) {
      return $http.post(baseUrl + '/requests', data);
    },
    getRequests: function (params) {
      return $http.get(baseUrl + '/requests', { params: params });
    },
    getRequestById: function (id) {
      return $http.get(baseUrl + '/requests/' + id);
    },
    getMyRequests: function () {
      return $http.get(baseUrl + '/requests/my/list');
    },
    respondToRequest: function (requestId, status) {
      return $http.post(baseUrl + '/requests/' + requestId + '/respond', { status: status });
    },
    fulfillRequest: function (requestId, payload) {
      return $http.post(baseUrl + '/requests/' + requestId + '/fulfill', payload);
    },
    broadcastSOS: function (requestId) {
      return $http.post(baseUrl + '/requests/' + requestId + '/broadcast');
    },
    updateRequestStatus: function (requestId, data) {
      return $http.patch(baseUrl + '/requests/' + requestId + '/status', data);
    },

    // Blood Banks & Global Inventory
    getBloodBanks: function (params) {
      return $http.get(baseUrl + '/blood-banks', { params: params });
    },
    getBloodBankById: function (id) {
      return $http.get(baseUrl + '/blood-banks/' + id);
    },
    getInventorySummary: function (params) {
      return $http.get(baseUrl + '/blood-banks/inventory/summary', { params: params });
    },
    adjustInventory: function (bankId, data) {
      return $http.post(baseUrl + '/blood-banks/' + bankId + '/inventory/adjust', data);
    },

    // Hospital Workflow APIs
    getHospitalDashboardStats: function () {
      return $http.get(baseUrl + '/blood-banks/hospital/dashboard-stats');
    },
    getHospitalInventory: function (params) {
      return $http.get(baseUrl + '/blood-banks/hospital/inventory', { params: params });
    },
    getHospitalTransactions: function (params) {
      return $http.get(baseUrl + '/blood-banks/hospital/transactions', { params: params });
    },
    hospitalAdjustStock: function (data) {
      return $http.post(baseUrl + '/blood-banks/hospital/inventory/adjust', data);
    },
    getHospitalIncomingRequests: function (params) {
      return $http.get(baseUrl + '/blood-banks/hospital/incoming-requests', { params: params });
    },
    checkStockForRequest: function (requestId) {
      return $http.get(baseUrl + '/blood-banks/hospital/check-stock/' + requestId);
    },
    approveAndReserveStock: function (requestId, payload) {
      return $http.post(baseUrl + '/blood-banks/hospital/requests/' + requestId + '/approve-reserve', payload);
    },
    issueBloodUnits: function (requestId, payload) {
      return $http.post(baseUrl + '/blood-banks/hospital/requests/' + requestId + '/issue', payload);
    },
    rejectHospitalRequest: function (requestId, payload) {
      return $http.post(baseUrl + '/blood-banks/hospital/requests/' + requestId + '/reject', payload);
    },
    getHospitalEmergencyAlerts: function (params) {
      return $http.get(baseUrl + '/blood-banks/hospital/emergency-alerts', { params: params });
    },
    createEmergencyAlert: function (payload) {
      return $http.post(baseUrl + '/blood-banks/hospital/emergency-alerts', payload);
    },
    updateEmergencyAlert: function (id, payload) {
      return $http.patch(baseUrl + '/blood-banks/hospital/emergency-alerts/' + id, payload);
    },

    // Donation Camps
    getCamps: function (params) {
      return $http.get(baseUrl + '/camps', { params: params });
    },
    getCampById: function (id) {
      return $http.get(baseUrl + '/camps/' + id);
    },
    createCamp: function (data) {
      return $http.post(baseUrl + '/camps', data);
    },
    registerForCamp: function (campId, data) {
      return $http.post(baseUrl + '/camps/' + campId + '/register', data);
    },

    // Admin
    getAdminStats: function () {
      return $http.get(baseUrl + '/admin/stats');
    },
    getAllUsers: function (params) {
      return $http.get(baseUrl + '/admin/users', { params: params });
    },
    toggleUserStatus: function (userId) {
      return $http.patch(baseUrl + '/admin/users/' + userId + '/status');
    },
    verifyUser: function (userId) {
      return $http.patch(baseUrl + '/admin/users/' + userId + '/verify');
    },
    broadcastGlobalAlert: function (data) {
      return $http.post(baseUrl + '/admin/broadcast', data);
    },
    getAdminRequests: function (params) {
      return $http.get(baseUrl + '/admin/requests', { params: params });
    },
    getAdminDonations: function (params) {
      return $http.get(baseUrl + '/admin/donations', { params: params });
    },

    // Notifications
    getNotifications: function () {
      return $http.get(baseUrl + '/notifications');
    },
    markNotificationRead: function (id) {
      return $http.patch(baseUrl + '/notifications/' + id + '/read');
    }
  };
}]);
