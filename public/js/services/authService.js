/**
 * Authentication Service with JWT Token Management & Active User State
 */
app.factory('AuthService', ['$rootScope', '$q', 'ApiService', function ($rootScope, $q, ApiService) {
  var currentUser = null;
  var tokenKey = 'bdems_token';
  var userKey = 'bdems_user';

  // Load user from localStorage on start
  var storedUser = localStorage.getItem(userKey);
  if (storedUser) {
    try {
      currentUser = JSON.parse(storedUser);
    } catch (e) {
      currentUser = null;
    }
  }

  return {
    getCurrentUser: function () {
      return currentUser;
    },
    isLoggedIn: function () {
      return !!currentUser && !!localStorage.getItem(tokenKey);
    },
    getUserRole: function () {
      return currentUser ? currentUser.role : 'guest';
    },
    setSession: function (token, user) {
      currentUser = user;
      localStorage.setItem(tokenKey, token);
      localStorage.setItem(userKey, JSON.stringify(user));
      $rootScope.$broadcast('auth:changed', currentUser);
    },
    logout: function () {
      currentUser = null;
      localStorage.removeItem(tokenKey);
      localStorage.removeItem(userKey);
      $rootScope.$broadcast('auth:changed', null);
    },
    refreshUser: function () {
      var deferred = $q.defer();
      if (!localStorage.getItem(tokenKey)) {
        deferred.resolve(null);
        return deferred.promise;
      }
      ApiService.getMe().then(
        function (res) {
          if (res.data.success) {
            currentUser = res.data.user;
            localStorage.setItem(userKey, JSON.stringify(currentUser));
            $rootScope.$broadcast('auth:changed', currentUser);
            deferred.resolve(currentUser);
          }
        },
        function (err) {
          deferred.reject(err);
        }
      );
      return deferred.promise;
    }
  };
}]);
