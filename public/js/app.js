/**
 * Blood Donor & Emergency Management System (BDEMS)
 * AngularJS 1.8 Application Core
 */

var app = angular.module('bloodCareApp', []);

// Configuration & HTTP Interceptor for JWT Bearer Tokens
app.config(['$httpProvider', function ($httpProvider) {
  $httpProvider.interceptors.push(['$q', '$rootScope', function ($q, $rootScope) {
    return {
      request: function (config) {
        var token = localStorage.getItem('bdems_token');
        if (token && !config.headers.Authorization) {
          config.headers.Authorization = 'Bearer ' + token;
        }
        return config;
      },
      responseError: function (rejection) {
        if (rejection.status === 401) {
          // Token expired or invalid
          console.warn('[Auth Interceptor] 401 Unauthorized encountered.');
          $rootScope.$broadcast('auth:unauthorized');
        }
        return $q.reject(rejection);
      }
    };
  }]);
}]);

// Global Filters
app.filter('timeAgo', function () {
  return function (dateString) {
    if (!dateString) return 'Never';
    var date = new Date(dateString);
    var seconds = Math.floor((new Date() - date) / 1000);
    
    if (seconds < 60) return 'Just now';
    var minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + 'm ago';
    var hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + 'h ago';
    var days = Math.floor(hours / 24);
    if (days < 30) return days + 'd ago';
    return date.toLocaleDateString();
  };
});

app.filter('compatibilityList', function () {
  var matrix = {
    'A+': 'A+, A-, O+, O-',
    'A-': 'A-, O-',
    'B+': 'B+, B-, O+, O-',
    'B-': 'B-, O-',
    'AB+': 'Universal Recipient (All Groups)',
    'AB-': 'AB-, A-, B-, O-',
    'O+': 'O+, O-',
    'O-': 'O- (Universal Donor)'
  };
  return function (bloodGroup) {
    return matrix[bloodGroup] || bloodGroup;
  };
});

// Toast / Notification Service
app.factory('ToastService', ['$rootScope', '$timeout', function ($rootScope, $timeout) {
  var toasts = [];

  return {
    getToasts: function () {
      return toasts;
    },
    show: function (title, message, type) {
      var toast = {
        id: Date.now(),
        title: title || 'Notification',
        message: message,
        type: type || 'info' // success, danger, warning, info
      };
      toasts.push(toast);

      $timeout(function () {
        var index = toasts.indexOf(toast);
        if (index > -1) {
          toasts.splice(index, 1);
        }
      }, 5000);
    },
    success: function (msg, title) {
      this.show(title || 'Success', msg, 'success');
    },
    error: function (msg, title) {
      this.show(title || 'Error', msg, 'danger');
    },
    warning: function (msg, title) {
      this.show(title || 'Warning', msg, 'warning');
    },
    info: function (msg, title) {
      this.show(title || 'Information', msg, 'info');
    },
    remove: function (toast) {
      var index = toasts.indexOf(toast);
      if (index > -1) toasts.splice(index, 1);
    }
  };
}]);
