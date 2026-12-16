/**
 * Camp Controller: Donation Drives, Interactive Map & Slot Booking
 */
app.controller('CampController', [
  '$scope',
  '$rootScope',
  '$timeout',
  'ApiService',
  'AuthService',
  'ToastService',
  function ($scope, $rootScope, $timeout, ApiService, AuthService, ToastService) {
    $scope.campsList = [];
    $scope.selectedCamp = null;
    $scope.bookingSlot = '10:00 AM - 11:00 AM';
    
    // New Camp Form
    $scope.newCamp = {
      title: '',
      organizedBy: '',
      venue: '',
      city: 'New York',
      state: 'NY',
      startDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      endDate: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      startTime: '09:00 AM',
      endTime: '05:00 PM',
      contactPhone: '',
      targetUnits: 100,
      description: ''
    };

    var mapInstance = null;
    var markersGroup = null;

    $scope.fetchCamps = function () {
      ApiService.getCamps().then(function (res) {
        if (res.data.success) {
          $scope.campsList = res.data.camps;
          $scope.renderCampsOnMap();
        }
      });
    };

    // Initialize or refresh Leaflet map
    $scope.renderCampsOnMap = function () {
      $timeout(function () {
        var mapContainer = document.getElementById('campsMap');
        if (!mapContainer || typeof L === 'undefined') return;

        if (!mapInstance) {
          mapInstance = L.map('campsMap').setView([40.7128, -74.0060], 11);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors'
          }).addTo(mapInstance);
          markersGroup = L.layerGroup().addTo(mapInstance);
        } else {
          markersGroup.clearLayers();
          mapInstance.invalidateSize();
        }

        $scope.campsList.forEach(function (camp) {
          if (camp.lat && camp.lng) {
            var marker = L.marker([camp.lat, camp.lng]);
            var popupContent = `
              <div style="font-family: inherit;">
                <h6 style="color: #e63946; margin-bottom: 4px; font-weight: bold;">${camp.title}</h6>
                <p style="margin-bottom: 4px; font-size: 0.85rem;"><i class="bi bi-geo-alt-fill text-danger"></i> ${camp.venue}, ${camp.city}</p>
                <p style="margin-bottom: 6px; font-size: 0.8rem;"><i class="bi bi-calendar-event"></i> ${new Date(camp.startDate).toLocaleDateString()} (${camp.startTime} - ${camp.endTime})</p>
                <span class="badge bg-danger">${camp.status}</span>
              </div>
            `;
            marker.bindPopup(popupContent);
            markersGroup.addLayer(marker);
          }
        });
      }, 300);
    };

    // Listen to tab activation to resize map
    $rootScope.$on('camps:initMap', function () {
      $scope.renderCampsOnMap();
    });

    // Open Slot Booking Modal
    $scope.openBookingModal = function (camp) {
      if (!AuthService.isLoggedIn()) {
        ToastService.warning('Please log in as a donor to book a time slot.');
        $scope.$parent.navigate('login');
        return;
      }
      $scope.selectedCamp = camp;
      var modal = new bootstrap.Modal(document.getElementById('campBookingModal'));
      modal.show();
    };

    // Confirm Slot Booking
    $scope.confirmCampBooking = function () {
      ApiService.registerForCamp($scope.selectedCamp._id, { timeSlot: $scope.bookingSlot }).then(
        function (res) {
          if (res.data.success) {
            ToastService.success('You are registered for ' + $scope.selectedCamp.title + '!', 'Camp Slot Confirmed');
            bootstrap.Modal.getInstance(document.getElementById('campBookingModal')).hide();
            $scope.fetchCamps();
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Registration failed.');
        }
      );
    };

    // Create New Camp
    $scope.submitNewCamp = function () {
      ApiService.createCamp($scope.newCamp).then(
        function (res) {
          if (res.data.success) {
            ToastService.success(res.data.message, 'Camp Scheduled');
            bootstrap.Modal.getInstance(document.getElementById('newCampModal')).hide();
            $scope.fetchCamps();
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Failed to schedule camp.');
        }
      );
    };

    $scope.fetchCamps();
  }
]);
