/**
 * Auth Controller: Login, Registration & Profile Management
 */
app.controller('AuthController', [
  '$scope',
  'ApiService',
  'AuthService',
  'ToastService',
  function ($scope, ApiService, AuthService, ToastService) {
    // Login Form Model
    $scope.loginData = {
      email: '',
      password: ''
    };

    // Register Form Model
    $scope.registerData = {
      name: '',
      email: '',
      password: '',
      phone: '',
      role: 'donor',
      bloodGroup: 'O+',
      gender: 'Male',
      age: 25,
      weight: 65,
      location: {
        address: '',
        city: 'New York',
        state: 'NY',
        pincode: '10001'
      },
      hospitalInfo: {
        facilityName: '',
        licenseNumber: '',
        facilityType: 'Government Hospital',
        emergencyPhone: ''
      }
    };

    // Profile Model
    $scope.profileData = {};

    // Password Change Model
    $scope.passwordData = {
      currentPassword: '',
      newPassword: ''
    };

    $scope.submitting = false;

    // Handle Login
    $scope.submitLogin = function () {
      $scope.submitting = true;
      ApiService.login($scope.loginData).then(
        function (res) {
          $scope.submitting = false;
          if (res.data.success) {
            AuthService.setSession(res.data.token, res.data.user);
            ToastService.success('Welcome back, ' + res.data.user.name + '!', 'Login Successful');
            
            // Redirect based on role
            var role = res.data.user.role;
            if (role === 'admin') $scope.$parent.navigate('dashboard-admin');
            else if (role === 'hospital') $scope.$parent.navigate('dashboard-hospital');
            else if (role === 'recipient') $scope.$parent.navigate('dashboard-recipient');
            else $scope.$parent.navigate('dashboard-donor');

            // Reset login form
            $scope.loginData.password = '';
          }
        },
        function (err) {
          $scope.submitting = false;
          ToastService.error(err.data ? err.data.message : 'Invalid credentials.');
        }
      );
    };

    // Handle Register
    $scope.submitRegister = function () {
      $scope.submitting = true;
      ApiService.register($scope.registerData).then(
        function (res) {
          $scope.submitting = false;
          if (res.data.success) {
            AuthService.setSession(res.data.token, res.data.user);
            ToastService.success('Account created successfully!', 'Welcome to BloodCare Network');
            
            var role = res.data.user.role;
            if (role === 'admin') $scope.$parent.navigate('dashboard-admin');
            else if (role === 'hospital') $scope.$parent.navigate('dashboard-hospital');
            else if (role === 'recipient') $scope.$parent.navigate('dashboard-recipient');
            else $scope.$parent.navigate('dashboard-donor');
          }
        },
        function (err) {
          $scope.submitting = false;
          ToastService.error(err.data ? err.data.message : 'Registration failed. Please try again.');
        }
      );
    };

    // Save Profile Changes
    $scope.saveProfile = function () {
      ApiService.updateProfile($scope.profileData).then(
        function (res) {
          if (res.data.success) {
            ToastService.success('Profile updated successfully!');
            AuthService.refreshUser();
          }
        },
        function (err) {
          ToastService.error('Failed to update profile.');
        }
      );
    };

    // Change Password
    $scope.changePassword = function () {
      ApiService.changePassword($scope.passwordData).then(
        function (res) {
          if (res.data.success) {
            ToastService.success('Password updated successfully!');
            $scope.passwordData.currentPassword = '';
            $scope.passwordData.newPassword = '';
          }
        },
        function (err) {
          ToastService.error(err.data ? err.data.message : 'Failed to update password.');
        }
      );
    };

    // Initialize Profile Data if logged in
    $scope.$watch('$parent.currentUser', function (newVal) {
      if (newVal) {
        $scope.profileData = angular.copy(newVal);
      }
    });
  }
]);
