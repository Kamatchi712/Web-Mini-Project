/**
 * Request Controller: Emergency SOS Request Creation, Tracking & Donor Matching
 */
app.controller('RequestController', [
  '$scope',
  '$rootScope',
  'ApiService',
  'AuthService',
  'ToastService',
  function ($scope, $rootScope, ApiService, AuthService, ToastService) {
    // New Request Form Model
    $scope.newRequest = {
      patientName: '',
      patientAge: 30,
      patientGender: 'Male',
      bloodGroup: 'O+',
      componentType: 'Whole Blood',
      unitsRequired: 2,
      urgencyLevel: 'Critical - Immediate SOS',
      hospitalName: '',
      hospitalAddress: '',
      city: 'New York',
      state: 'NY',
      contactPerson: '',
      contactPhone: '',
      doctorName: '',
      caseDetails: ''
    };

    // Filter list
    $scope.requestFilters = {
      bloodGroup: 'All',
      city: '',
      urgencyLevel: 'All',
      status: 'All'
    };

    $scope.requestsList = [];
    $scope.myRequests = [];
    $scope.selectedRequest = null;
    $scope.submitting = false;

    // Fulfill modal payload
    $scope.fulfillData = {
      donorId: '',
      unitsDonated: 1,
      remarks: ''
    };

    // Fetch Public / Active Requests
    $scope.fetchRequests = function () {
      ApiService.getRequests($scope.requestFilters).then(function (res) {
        if (res.data.success) {
          $scope.requestsList = res.data.requests;
        }
      });
    };

    // Fetch My Submitted Requests
    $scope.fetchMyRequests = function () {
      if (!AuthService.isLoggedIn()) return;
      ApiService.getMyRequests().then(function (res) {
        if (res.data.success) {
          $scope.myRequests = res.data.requests;
        }
      });
    };

    // Create Blood Request / SOS
    $scope.submitBloodRequest = function () {
      if (!AuthService.isLoggedIn()) {
        ToastService.warning('Please log in or switch to a demo account to post a blood request.');
        $scope.$parent.navigate('login');
        return;
      }

      $scope.submitting = true;
      ApiService.createRequest($scope.newRequest).then(
        function (res) {
          $scope.submitting = false;
          if (res.data.success) {
            ToastService.success(res.data.message, '🚨 SOS Broadcasted!');
            $scope.fetchRequests();
            $scope.fetchMyRequests();
            $scope.$parent.navigate('requests');
            
            // Reset form
            $scope.newRequest.patientName = '';
            $scope.newRequest.hospitalName = '';
            $scope.newRequest.contactPerson = '';
            $scope.newRequest.contactPhone = '';
            $scope.newRequest.caseDetails = '';
          }
        },
        function (err) {
          $scope.submitting = false;
          ToastService.error(err.data ? err.data.message : 'Failed to post blood request.');
        }
      );
    };

    // View Request Details & Compatible Donors
    $scope.viewRequestDetails = function (requestId) {
      ApiService.getRequestById(requestId).then(function (res) {
        if (res.data.success) {
          $scope.selectedRequest = res.data.request;
          $scope.selectedRequest.compatibleAvailableDonors = res.data.compatibleAvailableDonors;
          var modal = new bootstrap.Modal(document.getElementById('requestDetailsModal'));
          modal.show();
        }
      });
    };

    // Donor responds to SOS
    $scope.respondToSOS = function (requestId, status) {
      if (!AuthService.isLoggedIn()) {
        ToastService.warning('Please log in as a donor to respond.');
        return;
      }

      ApiService.respondToRequest(requestId, status).then(
        function (res) {
          if (res.data.success) {
            ToastService.success('Your response (' + status + ') was recorded! The requester has been notified.');
            $scope.fetchRequests();
            if ($scope.selectedRequest && $scope.selectedRequest._id === requestId) {
              $scope.viewRequestDetails(requestId);
            }
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Error recording response.');
        }
      );
    };

    // Open Fulfill Modal
    $scope.openFulfillModal = function (request) {
      $scope.selectedRequest = request;
      $scope.fulfillData.unitsDonated = 1;
      $scope.fulfillData.remarks = '';
      if (request.matchedDonors && request.matchedDonors.length > 0) {
        $scope.fulfillData.donorId = request.matchedDonors[0].donor._id;
      }
      var modal = new bootstrap.Modal(document.getElementById('fulfillModal'));
      modal.show();
    };

    // Confirm Donation & Generate Certificate
    $scope.confirmFulfill = function () {
      if (!$scope.fulfillData.donorId) {
        ToastService.warning('Please select a donor.');
        return;
      }

      ApiService.fulfillRequest($scope.selectedRequest._id, $scope.fulfillData).then(
        function (res) {
          if (res.data.success) {
            ToastService.success('Donation recorded! Certificate #' + res.data.certificateNumber + ' generated!', 'Hero Donation Recorded');
            bootstrap.Modal.getInstance(document.getElementById('fulfillModal')).hide();
            $scope.fetchRequests();
            $scope.fetchMyRequests();
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Failed to record fulfillment.');
        }
      );
    };

    // Re-Broadcast Emergency SOS
    $scope.reBroadcastSOS = function (requestId) {
      ApiService.broadcastSOS(requestId).then(
        function (res) {
          if (res.data.success) {
            ToastService.success(res.data.message, 'Emergency Alert Sent');
          }
        },
        function (err) {
          ToastService.error('Failed to broadcast SOS alert.');
        }
      );
    };

    // Initial load & Event Listeners
    $rootScope.$on('recipient:init', function () {
      $scope.fetchMyRequests();
    });

    $scope.fetchRequests();
    if (AuthService.isLoggedIn()) {
      $scope.fetchMyRequests();
    }
  }
]);
