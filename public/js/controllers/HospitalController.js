/**
 * Hospital / Blood Bank Controller
 * Comprehensive Hospital Workflow Implementation
 * Sections:
 * 1. Overview (Live summary cards & KPIs)
 * 2. Blood Inventory (8 blood groups, batches, expiration alerts, transactions audit log)
 * 3. Incoming Requests (Check Stock First, Reserve, Issue, Reject)
 * 4. Donor Search & Coordination
 * 5. Emergency Alerts (Shortage detection, SOS coordination, re-alerting)
 * 6. Request History
 * 7. Notifications
 * 8. Hospital Profile
 */
app.controller('HospitalController', [
  '$scope',
  '$rootScope',
  'ApiService',
  'AuthService',
  'ToastService',
  function ($scope, $rootScope, ApiService, AuthService, ToastService) {
    // Current Active Tab
    $scope.hospitalTab = 'overview';

    // Summary Statistics & Dashboard KPIs
    $scope.dashboardStats = {
      totalUnitsAvailable: 0,
      totalUnitsReserved: 0,
      pendingRequests: 0,
      urgentRequests: 0,
      approvedRequests: 0,
      coordinatingRequests: 0,
      lowStockCount: 0,
      lowStockGroups: [],
      expiringUnitsCount: 0,
      activeEmergencyAlerts: 0,
      stockByGroup: {}
    };
    $scope.hospitalBankInfo = null;
    $scope.loadingStats = false;

    // Blood Inventory
    $scope.hospitalInventory = [];
    $scope.inventoryTransactions = [];
    $scope.loadingInventory = false;
    $scope.loadingTransactions = false;
    $scope.inventoryFilter = {
      bloodGroup: 'All',
      status: 'All'
    };

    // Inventory Adjustment Modal Form Model
    $scope.adjustForm = {
      bloodGroup: 'O+',
      componentType: 'Whole Blood',
      action: 'add',
      units: 1,
      batchNumber: '',
      expiryDays: 35,
      reason: ''
    };
    $scope.submittingAdjustment = false;

    // Incoming & Submitted Blood Requests
    $scope.incomingRequests = [];
    $scope.loadingIncoming = false;
    $scope.requestFilters = {
      bloodGroup: 'All',
      urgencyLevel: 'All',
      status: 'All',
      search: ''
    };

    // Check Stock First Workflow State
    $scope.stockCheckData = null;
    $scope.checkingStock = false;
    $scope.selectedRequest = null;

    // Issue Blood Units Form Model
    $scope.issueForm = {
      unitsToIssue: 1,
      recipientName: '',
      nurseStaff: '',
      remarks: ''
    };
    $scope.submittingIssue = false;

    // Reject Request Form Model
    $scope.rejectForm = {
      reason: ''
    };
    $scope.submittingReject = false;

    // Emergency Alerts Module
    $scope.emergencyAlertsList = [];
    $scope.loadingAlerts = false;
    $scope.alertFilter = {
      status: 'All'
    };
    $scope.selectedAlert = null;
    $scope.updateAlertForm = {
      status: 'COORDINATING',
      note: ''
    };
    $scope.submittingAlertUpdate = false;

    // Donor Search & Coordination
    $scope.donorFilters = {
      bloodGroup: 'All',
      city: '',
      search: '',
      includeCompatible: true,
      availableOnly: 'true'
    };
    $scope.donorsList = [];
    $scope.loadingDonors = false;
    $scope.selectedDonor = null;

    // Hospital Facility Profile Form Model
    $scope.hospitalProfileForm = {};
    $scope.savingProfile = false;

    // Create Blood Request Model (Hospital Staff initiated)
    $scope.newRequest = {
      patientName: '',
      patientAge: 35,
      patientGender: 'Male',
      bloodGroup: 'O+',
      componentType: 'Whole Blood',
      unitsRequired: 2,
      urgencyLevel: 'Urgent',
      hospitalName: '',
      hospitalAddress: '',
      city: 'New York',
      state: 'NY',
      contactPerson: '',
      contactPhone: '',
      caseDetails: ''
    };
    $scope.submittingNewRequest = false;

    // ==========================================
    // 1. DASHBOARD OVERVIEW & KPIS
    // ==========================================
    $scope.fetchDashboardStats = function () {
      if (!AuthService.isLoggedIn()) return;
      $scope.loadingStats = true;
      ApiService.getHospitalDashboardStats().then(
        function (res) {
          $scope.loadingStats = false;
          if (res.data.success) {
            $scope.dashboardStats = res.data.stats;
            $scope.hospitalBankInfo = res.data.bank;
          }
        },
        function (err) {
          $scope.loadingStats = false;
          // Silent fallback or toast
        }
      );
    };

    // ==========================================
    // 2. BLOOD INVENTORY MANAGEMENT
    // ==========================================
    $scope.fetchHospitalInventory = function () {
      if (!AuthService.isLoggedIn()) return;
      $scope.loadingInventory = true;
      var params = {};
      if ($scope.inventoryFilter.bloodGroup !== 'All') {
        params.bloodGroup = $scope.inventoryFilter.bloodGroup;
      }

      ApiService.getHospitalInventory(params).then(
        function (res) {
          $scope.loadingInventory = false;
          if (res.data.success) {
            $scope.hospitalInventory = res.data.inventory;
          }
        },
        function () {
          $scope.loadingInventory = false;
          ToastService.error('Failed to load hospital inventory.');
        }
      );
    };

    $scope.fetchTransactions = function () {
      if (!AuthService.isLoggedIn()) return;
      $scope.loadingTransactions = true;
      ApiService.getHospitalTransactions().then(
        function (res) {
          $scope.loadingTransactions = false;
          if (res.data.success) {
            $scope.inventoryTransactions = res.data.transactions;
          }
        },
        function () {
          $scope.loadingTransactions = false;
        }
      );
    };

    $scope.openAdjustModal = function (group, comp, defaultAction) {
      if (group) $scope.adjustForm.bloodGroup = group;
      if (comp) $scope.adjustForm.componentType = comp;
      if (defaultAction) $scope.adjustForm.action = defaultAction;
      $scope.adjustForm.units = 1;
      $scope.adjustForm.batchNumber = 'BATCH-' + Math.floor(1000 + Math.random() * 9000);
      $scope.adjustForm.expiryDays = 35;
      $scope.adjustForm.reason = '';

      var modalEl = document.getElementById('adjustStockModal');
      if (modalEl) {
        var modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
      }
    };

    $scope.submitStockAdjustment = function () {
      $scope.submittingAdjustment = true;
      ApiService.hospitalAdjustStock($scope.adjustForm).then(
        function (res) {
          $scope.submittingAdjustment = false;
          if (res.data.success) {
            ToastService.success(res.data.message, 'Inventory Updated');
            var modalEl = document.getElementById('adjustStockModal');
            if (modalEl) {
              var instance = bootstrap.Modal.getInstance(modalEl);
              if (instance) instance.hide();
            }
            $scope.fetchHospitalInventory();
            $scope.fetchDashboardStats();
            $scope.fetchTransactions();
          }
        },
        function (err) {
          $scope.submittingAdjustment = false;
          ToastService.error(err.data ? err.data.message : 'Failed to update stock.');
        }
      );
    };

    // ==========================================
    // 3. INCOMING REQUESTS & "CHECK STOCK FIRST"
    // ==========================================
    $scope.fetchIncomingRequests = function () {
      if (!AuthService.isLoggedIn()) return;
      $scope.loadingIncoming = true;
      var params = {
        bloodGroup: $scope.requestFilters.bloodGroup,
        urgencyLevel: $scope.requestFilters.urgencyLevel,
        status: $scope.requestFilters.status,
        search: $scope.requestFilters.search
      };

      ApiService.getHospitalIncomingRequests(params).then(
        function (res) {
          $scope.loadingIncoming = false;
          if (res.data.success) {
            $scope.incomingRequests = res.data.requests;
          }
        },
        function () {
          $scope.loadingIncoming = false;
          ToastService.error('Failed to load blood requests.');
        }
      );
    };

    // Core Workflow: Check Stock First
    $scope.openCheckStockModal = function (req) {
      $scope.selectedRequest = req;
      $scope.checkingStock = true;
      $scope.stockCheckData = null;

      var modalEl = document.getElementById('checkStockModal');
      if (modalEl) {
        var modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
      }

      ApiService.checkStockForRequest(req._id).then(
        function (res) {
          $scope.checkingStock = false;
          if (res.data.success) {
            $scope.stockCheckData = res.data;
          }
        },
        function (err) {
          $scope.checkingStock = false;
          ToastService.error(err.data ? err.data.message : 'Error checking inventory stock.');
        }
      );
    };

    // Scenario A: Approve & Reserve Available Stock
    $scope.approveAndReserve = function (req, unitsToReserve) {
      var qty = unitsToReserve || (req ? req.unitsRequired : 1);
      ApiService.approveAndReserveStock(req._id, { unitsToReserve: qty }).then(
        function (res) {
          if (res.data.success) {
            ToastService.success(res.data.message, 'Units Reserved');
            var modalEl = document.getElementById('checkStockModal');
            if (modalEl) {
              var instance = bootstrap.Modal.getInstance(modalEl);
              if (instance) instance.hide();
            }
            $scope.fetchIncomingRequests();
            $scope.fetchDashboardStats();
            $scope.fetchHospitalInventory();
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Failed to approve and reserve stock.');
        }
      );
    };

    // Issue Blood Units Modal
    $scope.openIssueModal = function (req) {
      $scope.selectedRequest = req;
      $scope.issueForm = {
        unitsToIssue: req.unitsReserved || req.unitsRequired || 1,
        recipientName: req.patientName,
        nurseStaff: '',
        remarks: ''
      };

      var modalEl = document.getElementById('issueUnitsModal');
      if (modalEl) {
        var modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
      }
    };

    $scope.confirmIssue = function () {
      if (!$scope.selectedRequest) return;
      $scope.submittingIssue = true;

      ApiService.issueBloodUnits($scope.selectedRequest._id, $scope.issueForm).then(
        function (res) {
          $scope.submittingIssue = false;
          if (res.data.success) {
            ToastService.success(res.data.message, 'Blood Issued');
            var modalEl = document.getElementById('issueUnitsModal');
            if (modalEl) {
              var instance = bootstrap.Modal.getInstance(modalEl);
              if (instance) instance.hide();
            }
            $scope.fetchIncomingRequests();
            $scope.fetchDashboardStats();
            $scope.fetchHospitalInventory();
            $scope.fetchTransactions();
          }
        },
        function (err) {
          $scope.submittingIssue = false;
          ToastService.error(err.data ? err.data.message : 'Failed to issue blood units.');
        }
      );
    };

    // Reject Request Modal
    $scope.openRejectModal = function (req) {
      $scope.selectedRequest = req;
      $scope.rejectForm = {
        reason: 'Insufficient stock and emergency donor unavailability.'
      };

      var modalEl = document.getElementById('rejectRequestModal');
      if (modalEl) {
        var modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
      }
    };

    $scope.confirmReject = function () {
      if (!$scope.selectedRequest) return;
      $scope.submittingReject = true;

      ApiService.rejectHospitalRequest($scope.selectedRequest._id, $scope.rejectForm).then(
        function (res) {
          $scope.submittingReject = false;
          if (res.data.success) {
            ToastService.success(res.data.message, 'Request Rejected');
            var modalEl = document.getElementById('rejectRequestModal');
            if (modalEl) {
              var instance = bootstrap.Modal.getInstance(modalEl);
              if (instance) instance.hide();
            }
            $scope.fetchIncomingRequests();
            $scope.fetchDashboardStats();
          }
        },
        function (err) {
          $scope.submittingReject = false;
          ToastService.error(err.data ? err.data.message : 'Failed to reject request.');
        }
      );
    };

    $scope.cancelRequest = function (reqId) {
      if (!confirm('Are you sure you want to cancel this request?')) return;
      ApiService.updateRequestStatus(reqId, { status: 'Cancelled', remarks: 'Cancelled by hospital authority.' }).then(
        function (res) {
          if (res.data.success) {
            ToastService.success('Request has been cancelled.');
            $scope.fetchIncomingRequests();
            $scope.fetchDashboardStats();
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Failed to cancel request.');
        }
      );
    };

    // ==========================================
    // 4. EMERGENCY ALERTS & DONOR COORDINATION (SCENARIO B)
    // ==========================================
    $scope.initiateEmergencyCoordination = function (req, shortage) {
      var note = 'Automated shortage detection: ' + shortage + ' unit(s) needed for patient ' + req.patientName;
      ApiService.createEmergencyAlert({ requestId: req._id, notes: note, reAlert: false }).then(
        function (res) {
          if (res.data.success) {
            ToastService.success(res.data.message, 'Emergency Coordination Initiated');
            var checkModalEl = document.getElementById('checkStockModal');
            if (checkModalEl) {
              var inst = bootstrap.Modal.getInstance(checkModalEl);
              if (inst) inst.hide();
            }
            $scope.hospitalTab = 'emergency-alerts';
            $scope.fetchEmergencyAlerts();
            $scope.fetchDashboardStats();
            $scope.fetchIncomingRequests();
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Failed to trigger emergency coordination.');
        }
      );
    };

    $scope.fetchEmergencyAlerts = function () {
      if (!AuthService.isLoggedIn()) return;
      $scope.loadingAlerts = true;
      var params = {};
      if ($scope.alertFilter.status !== 'All') {
        params.status = $scope.alertFilter.status;
      }

      ApiService.getHospitalEmergencyAlerts(params).then(
        function (res) {
          $scope.loadingAlerts = false;
          if (res.data.success) {
            $scope.emergencyAlertsList = res.data.alerts;
          }
        },
        function () {
          $scope.loadingAlerts = false;
          ToastService.error('Failed to load emergency alerts.');
        }
      );
    };

    $scope.reAlertDonors = function (alert) {
      if (!confirm('Re-dispatch SOS alert to all compatible donors in the area?')) return;
      ApiService.createEmergencyAlert({
        requestId: alert.relatedRequest._id || alert.relatedRequest,
        reAlert: true,
        notes: 'Deliberate re-alert dispatched by hospital staff.'
      }).then(
        function (res) {
          if (res.data.success) {
            ToastService.success(res.data.message, 'Donors Re-Alerted');
            $scope.fetchEmergencyAlerts();
            $scope.fetchDashboardStats();
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Failed to re-alert donors.');
        }
      );
    };

    $scope.openUpdateAlertModal = function (alert) {
      $scope.selectedAlert = alert;
      $scope.updateAlertForm = {
        status: alert.status,
        note: ''
      };

      var modalEl = document.getElementById('updateAlertModal');
      if (modalEl) {
        var modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
      }
    };

    $scope.confirmUpdateAlert = function () {
      if (!$scope.selectedAlert) return;
      $scope.submittingAlertUpdate = true;

      ApiService.updateEmergencyAlert($scope.selectedAlert._id, $scope.updateAlertForm).then(
        function (res) {
          $scope.submittingAlertUpdate = false;
          if (res.data.success) {
            ToastService.success(res.data.message, 'Alert Updated');
            var modalEl = document.getElementById('updateAlertModal');
            if (modalEl) {
              var inst = bootstrap.Modal.getInstance(modalEl);
              if (inst) inst.hide();
            }
            $scope.fetchEmergencyAlerts();
            $scope.fetchDashboardStats();
          }
        },
        function (err) {
          $scope.submittingAlertUpdate = false;
          ToastService.error(err.data ? err.data.message : 'Failed to update alert.');
        }
      );
    };

    // ==========================================
    // 5. DONOR SEARCH & DIRECT NOTIFICATION
    // ==========================================
    $scope.searchDonors = function () {
      $scope.loadingDonors = true;
      var params = {
        bloodGroup: $scope.donorFilters.bloodGroup,
        city: $scope.donorFilters.city,
        search: $scope.donorFilters.search,
        includeCompatible: $scope.donorFilters.includeCompatible,
        availableOnly: $scope.donorFilters.availableOnly
      };

      ApiService.getDonors(params).then(
        function (res) {
          $scope.loadingDonors = false;
          if (res.data.success) {
            $scope.donorsList = res.data.donors;
          }
        },
        function () {
          $scope.loadingDonors = false;
          ToastService.error('Failed to search donors.');
        }
      );
    };

    $scope.viewDonorDetails = function (donorId) {
      ApiService.getDonorById(donorId).then(function (res) {
        if (res.data.success) {
          $scope.selectedDonor = res.data.donor;
          $scope.selectedDonor.recentDonations = res.data.recentDonations;
          var modalEl = document.getElementById('hospitalDonorDetailsModal');
          if (modalEl) {
            var modal = bootstrap.Modal.getOrCreateInstance(modalEl);
            modal.show();
          }
        }
      });
    };

    // ==========================================
    // 6. CREATE BLOOD REQUEST (STAFF DISPATCH)
    // ==========================================
    $scope.submitHospitalRequest = function () {
      $scope.submittingNewRequest = true;
      ApiService.createRequest($scope.newRequest).then(
        function (res) {
          $scope.submittingNewRequest = false;
          if (res.data.success) {
            ToastService.success(res.data.message, 'Request Submitted');
            $scope.fetchIncomingRequests();
            $scope.fetchDashboardStats();
            $scope.hospitalTab = 'incoming-requests';

            // Reset patient fields
            $scope.newRequest.patientName = '';
            $scope.newRequest.caseDetails = '';
            $scope.newRequest.unitsRequired = 2;
          }
        },
        function (err) {
          $scope.submittingNewRequest = false;
          ToastService.error(err.data ? err.data.message : 'Failed to submit blood request.');
        }
      );
    };

    // ==========================================
    // 7. HOSPITAL PROFILE MANAGEMENT
    // ==========================================
    $scope.initHospitalProfile = function () {
      var user = AuthService.getCurrentUser();
      if (user) {
        $scope.hospitalProfileForm = angular.copy(user);
        if (!$scope.hospitalProfileForm.hospitalInfo) {
          $scope.hospitalProfileForm.hospitalInfo = {
            facilityName: user.name || 'Central Memorial Hospital',
            licenseNumber: 'BB-LIC-2025-001',
            facilityType: 'Government Hospital',
            emergencyPhone: user.phone || '',
            operatingHours: '24/7'
          };
        }
        if (!$scope.hospitalProfileForm.location) {
          $scope.hospitalProfileForm.location = { city: 'New York', state: 'NY', address: '' };
        }
        if (!$scope.newRequest.hospitalName) {
          $scope.newRequest.hospitalName = $scope.hospitalProfileForm.hospitalInfo.facilityName || user.name;
        }
        if (!$scope.newRequest.city && $scope.hospitalProfileForm.location) {
          $scope.newRequest.city = $scope.hospitalProfileForm.location.city;
        }
        if (!$scope.newRequest.contactPerson) {
          $scope.newRequest.contactPerson = user.name;
        }
        if (!$scope.newRequest.contactPhone) {
          $scope.newRequest.contactPhone = user.phone;
        }
      }
    };

    $scope.saveHospitalProfile = function () {
      $scope.savingProfile = true;
      ApiService.updateProfile($scope.hospitalProfileForm).then(
        function (res) {
          $scope.savingProfile = false;
          if (res.data.success) {
            ToastService.success('Hospital profile updated successfully!', 'Profile Saved');
            AuthService.setSession(localStorage.getItem('bdems_token'), res.data.user);
          }
        },
        function (err) {
          $scope.savingProfile = false;
          ToastService.error(err.data ? err.data.message : 'Failed to update profile.');
        }
      );
    };

    // ==========================================
    // INITIALIZATION & EVENT LISTENERS
    // ==========================================
    $rootScope.$on('hospital:init', function () {
      $scope.initHospitalProfile();
      $scope.fetchDashboardStats();
      $scope.fetchHospitalInventory();
      $scope.fetchIncomingRequests();
      $scope.fetchEmergencyAlerts();
    });

    $scope.$on('auth:changed', function (event, user) {
      if (user && user.role === 'hospital') {
        $scope.initHospitalProfile();
        $scope.fetchDashboardStats();
        $scope.fetchHospitalInventory();
        $scope.fetchIncomingRequests();
      }
    });

    if (AuthService.isLoggedIn() && AuthService.getUserRole() === 'hospital') {
      $scope.initHospitalProfile();
      $scope.fetchDashboardStats();
      $scope.fetchHospitalInventory();
      $scope.fetchIncomingRequests();
    }
  }
]);
