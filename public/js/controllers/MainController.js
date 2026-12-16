/**
 * Main Global Controller: View routing, Ticker, Demo Logins & Notifications
 */
app.controller('MainController', [
  '$scope',
  '$rootScope',
  'AuthService',
  'ApiService',
  'ToastService',
  function ($scope, $rootScope, AuthService, ApiService, ToastService) {
    // Current Active SPA View - If logged in, redirect to role dashboard; if guest, default to login view
    $scope.currentUser = AuthService.getCurrentUser();
    if ($scope.currentUser) {
      var initialRole = $scope.currentUser.role;
      if (initialRole === 'admin') $scope.activeView = 'dashboard-admin';
      else if (initialRole === 'hospital') $scope.activeView = 'dashboard-hospital';
      else if (initialRole === 'recipient') $scope.activeView = 'dashboard-recipient';
      else $scope.activeView = 'dashboard-donor';
    } else {
      $scope.activeView = 'login';
    }

    $scope.toasts = ToastService.getToasts();
    
    // Notifications State
    $scope.unreadNotificationsCount = 0;
    $scope.notificationsList = [];

    // Critical Emergency Ticker data
    $scope.criticalRequests = [];
    $scope.globalStats = {
      totalDonors: 0,
      activeEmergencies: 0,
      totalUnitsCollected: 0,
      totalLivesImpacted: 0
    };

    // Navigation Switcher with Strict Role Guarding
    $scope.navigate = function (viewName, extraData) {
      var user = AuthService.getCurrentUser();
      var role = user ? user.role : 'guest';

      // Guard role-specific dashboards
      if (viewName === 'dashboard-admin') {
        if (!user) {
          ToastService.warning('Please log in as an administrator.');
          $scope.activeView = 'login';
          return;
        }
        if (role !== 'admin') {
          ToastService.error('Access Denied: Administrator privileges required.');
          return;
        }
      }

      if (viewName === 'dashboard-hospital') {
        if (!user) {
          ToastService.warning('Please log in as hospital staff.');
          $scope.activeView = 'login';
          return;
        }
        if (role !== 'hospital' && role !== 'admin') {
          ToastService.error('Access Denied: Hospital portal access only.');
          return;
        }
      }

      if (viewName === 'dashboard-donor') {
        if (!user) {
          ToastService.warning('Please log in as a blood donor.');
          $scope.activeView = 'login';
          return;
        }
        if (role !== 'donor' && role !== 'admin') {
          ToastService.error('Access Denied: Donor portal access only.');
          return;
        }
      }

      if (viewName === 'dashboard-recipient') {
        if (!user) {
          ToastService.warning('Please log in as a patient / requester.');
          $scope.activeView = 'login';
          return;
        }
        if (role !== 'recipient' && role !== 'admin') {
          ToastService.error('Access Denied: Recipient portal access only.');
          return;
        }
      }

      $scope.activeView = viewName;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      
      // Pass optional data to views
      if (extraData) {
        $rootScope.$broadcast('view:navigate', { view: viewName, data: extraData });
      }

      // Initialize maps or charts or data if navigating to those tabs
      if (viewName === 'camps') {
        $rootScope.$broadcast('camps:initMap');
      } else if (viewName === 'dashboard-admin') {
        $rootScope.$broadcast('admin:initCharts');
      } else if (viewName === 'dashboard-donor') {
        $rootScope.$broadcast('donor:init');
      } else if (viewName === 'dashboard-hospital') {
        $rootScope.$broadcast('hospital:init');
      } else if (viewName === 'dashboard-recipient') {
        $rootScope.$broadcast('recipient:init');
      }
    };

    // Listen to authentication changes
    $scope.$on('auth:changed', function (event, user) {
      $scope.currentUser = user;
      if (user) {
        $scope.fetchNotifications();
      } else {
        $scope.unreadNotificationsCount = 0;
        $scope.notificationsList = [];
      }
    });

    $scope.$on('auth:unauthorized', function () {
      AuthService.logout();
      ToastService.warning('Session expired. Please log in again.');
      $scope.navigate('login');
    });

    // Quick 1-Click Demo Login Helper
    $scope.quickLogin = function (roleType) {
      var credentials = {
        admin: { email: 'admin@bloodcare.org', password: 'Admin@123' },
        hospital: { email: 'cityhospital@bloodcare.org', password: 'Hospital@123' },
        donor_o_neg: { email: 'sarah.connor@gmail.com', password: 'Donor@123' },
        donor_o_pos: { email: 'john.doe@gmail.com', password: 'Donor@123' },
        recipient: { email: 'mark.requester@gmail.com', password: 'User@123' }
      }[roleType];

      if (!credentials) return;

      ApiService.login(credentials).then(
        function (res) {
          if (res.data.success) {
            AuthService.setSession(res.data.token, res.data.user);
            ToastService.success('Switched to ' + res.data.user.name + ' (' + res.data.user.role.toUpperCase() + ')', 'Demo Switcher');
            
            // Navigate to appropriate role dashboard
            if (res.data.user.role === 'admin') $scope.navigate('dashboard-admin');
            else if (res.data.user.role === 'hospital') $scope.navigate('dashboard-hospital');
            else if (res.data.user.role === 'recipient') $scope.navigate('dashboard-recipient');
            else $scope.navigate('dashboard-donor');
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Quick login failed.');
        }
      );
    };

    $scope.logout = function () {
      AuthService.logout();
      ToastService.info('Logged out successfully.');
      $scope.navigate('login');
    };

    // Fetch Notifications
    $scope.fetchNotifications = function () {
      if (!AuthService.isLoggedIn()) return;
      ApiService.getNotifications().then(function (res) {
        if (res.data.success) {
          $scope.unreadNotificationsCount = res.data.unreadCount;
          $scope.notificationsList = res.data.notifications;
        }
      });
    };

    $scope.markAllNotificationsRead = function () {
      ApiService.markNotificationRead('mark-all').then(function () {
        $scope.unreadNotificationsCount = 0;
        $scope.notificationsList.forEach(function (n) { n.isRead = true; });
        ToastService.success('All notifications marked as read.');
      });
    };

    // Load Live Ticker & Global Stats
    $scope.loadTickerAndStats = function () {
      ApiService.getRequests({ urgencyLevel: 'Critical - Immediate SOS', limit: 5 }).then(function (res) {
        if (res.data.success) {
          $scope.criticalRequests = res.data.requests;
        }
      });

      // Quick summary for home banner
      ApiService.getAdminStats().then(
        function (res) {
          if (res.data.success) {
            $scope.globalStats = res.data.stats;
          }
        },
        function () {
          // Fallback stats if public
          $scope.globalStats = {
            totalDonors: 120,
            activeEmergencies: 4,
            totalUnitsCollected: 450,
            totalLivesImpacted: 1350
          };
        }
      );
    };

    $scope.dismissToast = function (toast) {
      ToastService.remove(toast);
    };

    // Initial load
    $scope.loadTickerAndStats();
    if (AuthService.isLoggedIn()) {
      $scope.fetchNotifications();
    }
  }
]);
