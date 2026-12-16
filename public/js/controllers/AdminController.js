/**
 * Admin Controller: KPIs, User Management, Request Approvals, Inventory & Reports
 */
app.controller('AdminController', [
  '$scope',
  '$rootScope',
  '$timeout',
  'ApiService',
  'AuthService',
  'ToastService',
  function ($scope, $rootScope, $timeout, ApiService, AuthService, ToastService) {
    $scope.adminTab = 'overview'; // overview, donors, hospitals, requests, inventory, donations, broadcast
    $scope.adminStats = {};
    $scope.usersList = [];
    $scope.allRequests = [];
    $scope.allDonations = [];
    $scope.bloodBanksList = [];
    $scope.globalInventorySummary = [];

    // Filters
    $scope.userFilters = {
      role: 'All',
      search: '',
      isActive: 'All'
    };

    $scope.requestFilters = {
      status: 'All',
      bloodGroup: 'All',
      search: ''
    };

    // Stock Adjustment Form Model
    $scope.adjustForm = {
      bankId: '',
      bloodGroup: 'O+',
      componentType: 'Whole Blood',
      action: 'add',
      units: 1,
      batchNumber: ''
    };

    // System Broadcast Model
    $scope.broadcastForm = {
      title: 'CRITICAL BLOOD SHORTAGE ALERT',
      message: 'Urgent need for O-Negative and B-Positive blood donors across regional hospitals. Please visit the nearest blood center or mobile camp today.',
      urgency: 'critical',
      targetRole: 'donor'
    };

    var stockChartInstance = null;
    var donorChartInstance = null;

    // 1. Fetch KPI Dashboard Stats
    $scope.fetchAdminStats = function () {
      ApiService.getAdminStats().then(function (res) {
        if (res.data.success) {
          $scope.adminStats = res.data.stats;
          $scope.renderCharts();
        }
      });
    };

    // 2. Fetch Users Directory
    $scope.fetchUsers = function () {
      ApiService.getAllUsers($scope.userFilters).then(function (res) {
        if (res.data.success) {
          $scope.usersList = res.data.users;
        }
      });
    };

    // 3. Fetch All Blood Requests & Approve/Reject
    $scope.fetchAdminRequests = function () {
      ApiService.getAdminRequests($scope.requestFilters).then(function (res) {
        if (res.data.success) {
          $scope.allRequests = res.data.requests;
        }
      });
    };

    $scope.adminUpdateRequestStatus = function (reqId, status) {
      var note = status === 'Approved' ? 'Approved by system administrator.' : 'Rejected by administrator due to verification requirements.';
      ApiService.updateRequestStatus(reqId, { status: status, remarks: note }).then(
        function (res) {
          if (res.data.success) {
            ToastService.success('Blood request has been ' + status + '!', 'Status Updated');
            $scope.fetchAdminRequests();
            $scope.fetchAdminStats();
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Failed to update request status.');
        }
      );
    };

    // 4. Fetch Completed Donations & Transfusion Reports
    $scope.fetchAdminDonations = function () {
      ApiService.getAdminDonations().then(function (res) {
        if (res.data.success) {
          $scope.allDonations = res.data.donations;
        }
      });
    };

    // 5. Blood Bank Inventory Management
    $scope.fetchInventory = function () {
      ApiService.getInventorySummary().then(function (res) {
        if (res.data.success) {
          $scope.globalInventorySummary = res.data.summary;
        }
      });
      ApiService.getBloodBanks().then(function (res) {
        if (res.data.success) {
          $scope.bloodBanksList = res.data.bloodBanks;
          if ($scope.bloodBanksList.length > 0 && !$scope.adjustForm.bankId) {
            $scope.adjustForm.bankId = $scope.bloodBanksList[0]._id;
          }
        }
      });
    };

    $scope.openAdjustModal = function (group, comp) {
      if (group) $scope.adjustForm.bloodGroup = group;
      if (comp) $scope.adjustForm.componentType = comp;
      $scope.adjustForm.units = 1;
      $scope.adjustForm.action = 'add';
      $scope.adjustForm.batchNumber = 'BATCH-ADM-' + Math.floor(1000 + Math.random() * 9000);

      var modal = new bootstrap.Modal(document.getElementById('adminAdjustStockModal'));
      modal.show();
    };

    $scope.submitAdminStockAdjustment = function () {
      if (!$scope.adjustForm.bankId) {
        ToastService.warning('Please select a facility blood bank.');
        return;
      }
      ApiService.adjustInventory($scope.adjustForm.bankId, $scope.adjustForm).then(
        function (res) {
          if (res.data.success) {
            ToastService.success(res.data.message, 'Inventory Updated');
            bootstrap.Modal.getInstance(document.getElementById('adminAdjustStockModal')).hide();
            $scope.fetchInventory();
            $scope.fetchAdminStats();
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Failed to adjust inventory units.');
        }
      );
    };

    // 6. User Verification & Status Toggle
    $scope.toggleUser = function (user) {
      ApiService.toggleUserStatus(user._id).then(
        function (res) {
          if (res.data.success) {
            user.isActive = res.data.user.isActive;
            ToastService.success(res.data.message);
            $scope.fetchAdminStats();
          }
        },
        function (err) {
          ToastService.error('Failed to change user status.');
        }
      );
    };

    $scope.verifyUser = function (user) {
      ApiService.verifyUser(user._id).then(
        function (res) {
          if (res.data.success) {
            user.isVerified = true;
            ToastService.success(res.data.message);
          }
        },
        function (err) {
          ToastService.error('Failed to verify user.');
        }
      );
    };

    // 7. System Broadcast
    $scope.sendBroadcast = function () {
      ApiService.broadcastGlobalAlert($scope.broadcastForm).then(
        function (res) {
          if (res.data.success) {
            ToastService.success(res.data.message, 'Global Red Alert Sent');
            bootstrap.Modal.getInstance(document.getElementById('broadcastModal')).hide();
          }
        },
        function (err) {
          ToastService.error('Failed to send broadcast.');
        }
      );
    };

    // 8. Visual Charts
    $scope.renderCharts = function () {
      $timeout(function () {
        if (typeof Chart === 'undefined') return;

        // Stock Chart
        var stockCtx = document.getElementById('adminStockChart');
        if (stockCtx && $scope.adminStats.inventoryByGroup) {
          if (stockChartInstance) stockChartInstance.destroy();

          var labels = $scope.adminStats.inventoryByGroup.map(function (item) { return item._id; });
          var data = $scope.adminStats.inventoryByGroup.map(function (item) { return item.totalUnits; });

          stockChartInstance = new Chart(stockCtx, {
            type: 'bar',
            data: {
              labels: labels,
              datasets: [{
                label: 'Available Units',
                data: data,
                backgroundColor: '#e63946',
                borderRadius: 6
              }]
            },
            options: {
              responsive: true,
              plugins: { legend: { display: false } },
              scales: { y: { beginAtZero: true } }
            }
          });
        }

        // Donor Chart
        var donorCtx = document.getElementById('adminDonorChart');
        if (donorCtx && $scope.adminStats.donorsByGroup) {
          if (donorChartInstance) donorChartInstance.destroy();

          var dLabels = $scope.adminStats.donorsByGroup.map(function (item) { return item._id; });
          var dData = $scope.adminStats.donorsByGroup.map(function (item) { return item.count; });

          donorChartInstance = new Chart(donorCtx, {
            type: 'doughnut',
            data: {
              labels: dLabels,
              datasets: [{
                data: dData,
                backgroundColor: [
                  '#e63946', '#f4a261', '#2a9d8f', '#e76f51',
                  '#457b9d', '#1d3557', '#8338ec', '#ff006e'
                ]
              }]
            },
            options: {
              responsive: true,
              plugins: { legend: { position: 'bottom' } }
            }
          });
        }
      }, 300);
    };

    // Initialization Events
    $rootScope.$on('admin:initCharts', function () {
      $scope.fetchAdminStats();
      $scope.fetchUsers();
      $scope.fetchAdminRequests();
      $scope.fetchAdminDonations();
      $scope.fetchInventory();
    });

    if (AuthService.getUserRole() === 'admin') {
      $scope.fetchAdminStats();
      $scope.fetchUsers();
      $scope.fetchAdminRequests();
      $scope.fetchAdminDonations();
      $scope.fetchInventory();
    }
  }
]);
