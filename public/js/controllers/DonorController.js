/**
 * Donor Controller: Search Donors, Compatibility Calculator, Eligibility Quiz & Certificates
 */
app.controller('DonorController', [
  '$scope',
  '$rootScope',
  'ApiService',
  'AuthService',
  'ToastService',
  function ($scope, $rootScope, ApiService, AuthService, ToastService) {
    // Search Filters
    $scope.filters = {
      bloodGroup: 'All',
      city: '',
      includeCompatible: true,
      availableOnly: 'true',
      search: ''
    };

    $scope.donorsList = [];
    $scope.totalDonors = 0;
    $scope.loading = false;
    $scope.selectedDonor = null;

    // Leaderboard
    $scope.leaderboard = [];

    // Eligibility Quiz Form
    $scope.quiz = {
      age: 25,
      weight: 65,
      gender: 'Male',
      lastDonatedMonthsAgo: 4,
      hadTattooLast6Months: false,
      hasChronicDisease: false,
      isTakingAntibiotics: false,
      isPregnantOrLactating: false
    };
    $scope.quizResult = null;

    // Certificate Search & Viewer
    $scope.searchCertId = '';
    $scope.activeCertificate = null;

    // Fetch Donors with filters
    $scope.fetchDonors = function () {
      $scope.loading = true;
      var params = {
        bloodGroup: $scope.filters.bloodGroup,
        city: $scope.filters.city,
        includeCompatible: $scope.filters.includeCompatible,
        availableOnly: $scope.filters.availableOnly,
        search: $scope.filters.search
      };

      ApiService.getDonors(params).then(
        function (res) {
          $scope.loading = false;
          if (res.data.success) {
            $scope.donorsList = res.data.donors;
            $scope.totalDonors = res.data.total;
          }
        },
        function (err) {
          $scope.loading = false;
          ToastService.error('Failed to load donors list.');
        }
      );
    };

    // Load Donor Leaderboard
    $scope.fetchLeaderboard = function () {
      ApiService.getLeaderboard().then(function (res) {
        if (res.data.success) {
          $scope.leaderboard = res.data.leaderboard;
        }
      });
    };

    // Run Eligibility Screening
    $scope.submitEligibilityQuiz = function () {
      ApiService.checkEligibility($scope.quiz).then(
        function (res) {
          if (res.data.success) {
            $scope.quizResult = res.data;
            if (res.data.isEligible) {
              ToastService.success('You are eligible to donate blood!', 'Eligibility Check Passed');
            } else {
              ToastService.warning('You are currently deferred. See reasons below.', 'Eligibility Deferred');
            }
          }
        },
        function (err) {
          ToastService.error('Error processing eligibility quiz.');
        }
      );
    };

    // Toggle Availability (For logged in donor)
    $scope.toggleMyAvailability = function (status) {
      ApiService.toggleAvailability(status).then(
        function (res) {
          if (res.data.success) {
            ToastService.success(res.data.message);
            if ($scope.$parent.currentUser) {
              $scope.$parent.currentUser.availableToDonate = res.data.availableToDonate;
            }
          }
        },
        function (err) {
          ToastService.error('Failed to update availability.');
        }
      );
    };

    // View Donor Details Modal
    $scope.viewDonorDetails = function (donorId) {
      ApiService.getDonorById(donorId).then(function (res) {
        if (res.data.success) {
          $scope.selectedDonor = res.data.donor;
          $scope.selectedDonor.recentDonations = res.data.recentDonations;
          var modal = new bootstrap.Modal(document.getElementById('donorDetailsModal'));
          modal.show();
        }
      });
    };

    // Certificate Search & View
    $scope.lookupCertificate = function (certNumber) {
      var idToSearch = certNumber || $scope.searchCertId;
      if (!idToSearch) {
        ToastService.warning('Please enter a Certificate ID.');
        return;
      }

      ApiService.getCertificate(idToSearch.trim()).then(
        function (res) {
          if (res.data.success) {
            $scope.activeCertificate = res.data.certificate;
            var modal = new bootstrap.Modal(document.getElementById('certificateModal'));
            modal.show();
          }
        },
        function (err) {
          ToastService.error('Certificate not found. Please verify the ID number.');
        }
      );
    };

    $scope.printCertificate = function () {
      window.print();
    };

    // Donor Dashboard Specific State
    $scope.donorTab = 'requests';
    $scope.myDonations = [];
    $scope.relevantRequests = [];
    $scope.profileForm = {};
    $scope.savingProfile = false;

    // Initialize Profile Form
    $scope.initProfile = function () {
      var user = AuthService.getCurrentUser();
      if (user) {
        $scope.profileForm = angular.copy(user);
        if (!$scope.profileForm.location) {
          $scope.profileForm.location = { city: 'Central City', state: '', address: '', pincode: '' };
        }
      }
    };

    // Save Profile Changes
    $scope.saveMyProfile = function () {
      $scope.savingProfile = true;
      ApiService.updateProfile($scope.profileForm).then(
        function (res) {
          $scope.savingProfile = false;
          if (res.data.success) {
            ToastService.success('Donor profile updated successfully!', 'Profile Saved');
            AuthService.setSession(localStorage.getItem('bdems_token'), res.data.user);
          }
        },
        function (err) {
          $scope.savingProfile = false;
          ToastService.error(err.data ? err.data.message : 'Failed to update profile.');
        }
      );
    };

    // Fetch My Donation Records
    $scope.fetchMyDonations = function () {
      if (!AuthService.isLoggedIn()) return;
      ApiService.getMyDonations().then(function (res) {
        if (res.data.success) {
          $scope.myDonations = res.data.donations;
        }
      });
    };

    // Fetch Blood Requests Relevant to this Donor
    $scope.fetchRelevantRequests = function () {
      if (!AuthService.isLoggedIn()) return;
      ApiService.getRelevantRequests().then(function (res) {
        if (res.data.success) {
          $scope.relevantRequests = res.data.requests;
        }
      });
    };

    // Accept or Reject Request
    $scope.respondToRequest = function (requestId, status) {
      if (!AuthService.isLoggedIn()) {
        ToastService.warning('Please log in as a donor.');
        return;
      }

      ApiService.respondToRequest(requestId, status).then(
        function (res) {
          if (res.data.success) {
            ToastService.success('Request ' + status + ' successfully!', 'Response Recorded');
            $scope.fetchRelevantRequests();
            if ($scope.$parent.fetchNotifications) {
              $scope.$parent.fetchNotifications();
            }
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Error recording response.');
        }
      );
    };

    // Listen for tab navigation or auth events
    $rootScope.$on('donor:init', function () {
      $scope.initProfile();
      $scope.fetchMyDonations();
      $scope.fetchRelevantRequests();
      $scope.fetchDonors();
    });

    $scope.$on('auth:changed', function (event, user) {
      if (user && user.role === 'donor') {
        $scope.initProfile();
        $scope.fetchMyDonations();
        $scope.fetchRelevantRequests();
      }
    });

    // Initial loading
    $scope.fetchDonors();
    $scope.fetchLeaderboard();
    if (AuthService.isLoggedIn()) {
      $scope.initProfile();
      $scope.fetchMyDonations();
      $scope.fetchRelevantRequests();
    }
  }
]);
