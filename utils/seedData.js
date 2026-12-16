const mongoose = require('mongoose');
const User = require('../models/User');
const BloodBank = require('../models/BloodBank');
const Inventory = require('../models/Inventory');
const BloodRequest = require('../models/BloodRequest');
const Camp = require('../models/Camp');
const DonationRecord = require('../models/DonationRecord');
const Notification = require('../models/Notification');
const { connectDB, disconnectDB } = require('../config/db');
require('dotenv').config();

const seedDatabase = async () => {
  try {
    console.log('[Seeder] Connecting to database for seeding...');
    if (mongoose.connection.readyState === 0) {
      await connectDB();
    }

    // Check if admin user already exists
    const existingAdmin = await User.findOne({ email: 'admin@bloodcare.org' });
    if (existingAdmin) {
      console.log('[Seeder] Database already populated with seed data. Skipping.');
      return;
    }

    console.log('[Seeder] Clearing old records...');
    await Promise.all([
      User.deleteMany({}),
      BloodBank.deleteMany({}),
      Inventory.deleteMany({}),
      BloodRequest.deleteMany({}),
      Camp.deleteMany({}),
      DonationRecord.deleteMany({}),
      Notification.deleteMany({})
    ]);

    console.log('[Seeder] Creating Blood Bank facilities...');
    const bloodBanks = await BloodBank.insertMany([
      {
        name: 'Metro Apex Blood Center & Research Institute',
        licenseNumber: 'BB-LIC-2023-8891',
        category: 'Government',
        phone: '+1 (555) 019-2831',
        emergencyContact: '+1 (555) 019-9999',
        email: 'apexblood@healthnet.gov',
        website: 'https://bloodcare.org/metro-apex',
        location: {
          address: '450 Healthcare Ave, Medical District',
          city: 'New York',
          state: 'NY',
          pincode: '10001',
          lat: 40.7128,
          lng: -74.0060
        },
        operatingHours: '24/7 Round the Clock',
        hasComponentSeparation: true,
        managerName: 'Dr. Arthur Pendelton, MD'
      },
      {
        name: 'Red Cross Regional Blood Bank',
        licenseNumber: 'BB-LIC-2022-4412',
        category: 'Red Cross Society',
        phone: '+1 (555) 014-7722',
        emergencyContact: '+1 (555) 014-9111',
        email: 'contact@redcross-regional.org',
        website: 'https://redcross.org/regional',
        location: {
          address: '128 Humanitarian Way',
          city: 'New York',
          state: 'NY',
          pincode: '10002',
          lat: 40.7180,
          lng: -73.9950
        },
        operatingHours: '08:00 AM - 10:00 PM (Emergency 24/7)',
        hasComponentSeparation: true,
        managerName: 'Dr. Clara Barton, CMO'
      },
      {
        name: 'City Lifeline Charitable Blood Bank',
        licenseNumber: 'BB-LIC-2024-1029',
        category: 'Charitable Trust',
        phone: '+1 (555) 018-3344',
        emergencyContact: '+1 (555) 018-9988',
        email: 'lifeline@charityblood.org',
        website: 'https://lifelinecharity.org',
        location: {
          address: '88 Hope Boulevard',
          city: 'Los Angeles',
          state: 'CA',
          pincode: '90001',
          lat: 34.0522,
          lng: -118.2437
        },
        operatingHours: '24/7',
        hasComponentSeparation: true,
        managerName: 'Dr. Elena Rostova'
      }
    ]);

    console.log('[Seeder] Creating Users & Role Accounts...');
    const users = await User.create([
      {
        name: 'System Super Admin',
        email: 'admin@bloodcare.org',
        password: 'Admin@123',
        phone: '+1 (555) 999-0000',
        role: 'admin',
        isVerified: true
      },
      {
        name: 'Metro Hospital Blood Staff',
        email: 'cityhospital@bloodcare.org',
        password: 'Hospital@123',
        phone: '+1 (555) 019-2831',
        role: 'hospital',
        isVerified: true,
        hospitalInfo: {
          facilityName: 'Metro Apex Blood Center & Research Institute',
          licenseNumber: 'BB-LIC-2023-8891',
          facilityType: 'Government Hospital',
          emergencyPhone: '+1 (555) 019-9999',
          bloodBankRef: bloodBanks[0]._id
        }
      },
      {
        name: 'Red Cross Staff',
        email: 'redcross@bloodcare.org',
        password: 'Hospital@123',
        phone: '+1 (555) 014-7722',
        role: 'hospital',
        isVerified: true,
        hospitalInfo: {
          facilityName: 'Red Cross Regional Blood Bank',
          licenseNumber: 'BB-LIC-2022-4412',
          facilityType: 'Red Cross Blood Center',
          emergencyPhone: '+1 (555) 014-9111',
          bloodBankRef: bloodBanks[1]._id
        }
      },
      {
        name: 'Mark Davis (Patient Requester)',
        email: 'mark.requester@gmail.com',
        password: 'User@123',
        phone: '+1 (555) 017-4455',
        role: 'recipient',
        isVerified: true,
        location: {
          city: 'New York',
          state: 'NY',
          address: '22 Elm Street',
          pincode: '10001',
          lat: 40.7128,
          lng: -74.0060
        }
      },
      // Donors
      {
        name: 'Sarah Connor (Universal Donor O-)',
        email: 'sarah.connor@gmail.com',
        password: 'Donor@123',
        phone: '+1 (555) 011-1001',
        role: 'donor',
        bloodGroup: 'O-',
        gender: 'Female',
        age: 29,
        weight: 62,
        availableToDonate: true,
        lastDonationDate: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000),
        donationCount: 8,
        totalUnitsDonated: 8,
        rewardPoints: 850,
        badge: 'Gold Guardian',
        location: {
          city: 'New York',
          state: 'NY',
          address: '742 Evergreen Terrace',
          pincode: '10001',
          lat: 40.7150,
          lng: -74.0020
        },
        medicalEligibility: { isEligible: true, lastScreenedDate: new Date() }
      },
      {
        name: 'John Doe',
        email: 'john.doe@gmail.com',
        password: 'Donor@123',
        phone: '+1 (555) 012-2002',
        role: 'donor',
        bloodGroup: 'O+',
        gender: 'Male',
        age: 34,
        weight: 75,
        availableToDonate: true,
        lastDonationDate: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000),
        donationCount: 5,
        totalUnitsDonated: 5,
        rewardPoints: 520,
        badge: 'Gold Guardian',
        location: {
          city: 'New York',
          state: 'NY',
          address: '104 Broadway St',
          pincode: '10002',
          lat: 40.7140,
          lng: -74.0080
        },
        medicalEligibility: { isEligible: true, lastScreenedDate: new Date() }
      },
      {
        name: 'Rahul Sharma',
        email: 'rahul.sharma@gmail.com',
        password: 'Donor@123',
        phone: '+1 (555) 013-3003',
        role: 'donor',
        bloodGroup: 'A+',
        gender: 'Male',
        age: 26,
        weight: 68,
        availableToDonate: true,
        lastDonationDate: new Date(Date.now() - 95 * 24 * 60 * 60 * 1000),
        donationCount: 2,
        totalUnitsDonated: 2,
        rewardPoints: 220,
        badge: 'Bronze Life Saver',
        location: {
          city: 'New York',
          state: 'NY',
          address: '55 5th Ave',
          pincode: '10003',
          lat: 40.7300,
          lng: -73.9950
        },
        medicalEligibility: { isEligible: true, lastScreenedDate: new Date() }
      },
      {
        name: 'Priya Patel',
        email: 'priya.patel@gmail.com',
        password: 'Donor@123',
        phone: '+1 (555) 015-4004',
        role: 'donor',
        bloodGroup: 'B+',
        gender: 'Female',
        age: 28,
        weight: 58,
        availableToDonate: true,
        lastDonationDate: new Date(Date.now() - 130 * 24 * 60 * 60 * 1000),
        donationCount: 4,
        totalUnitsDonated: 4,
        rewardPoints: 440,
        badge: 'Silver Hero',
        location: {
          city: 'New York',
          state: 'NY',
          address: '320 Lexington Ave',
          pincode: '10016',
          lat: 40.7484,
          lng: -73.9857
        },
        medicalEligibility: { isEligible: true, lastScreenedDate: new Date() }
      },
      {
        name: 'Alex Smith (Universal Recipient AB+)',
        email: 'alex.smith@gmail.com',
        password: 'Donor@123',
        phone: '+1 (555) 016-5005',
        role: 'donor',
        bloodGroup: 'AB+',
        gender: 'Male',
        age: 31,
        weight: 80,
        availableToDonate: true,
        lastDonationDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
        donationCount: 1,
        totalUnitsDonated: 1,
        rewardPoints: 100,
        badge: 'Bronze Life Saver',
        location: {
          city: 'Los Angeles',
          state: 'CA',
          address: '700 Grand Ave',
          pincode: '90017',
          lat: 34.0500,
          lng: -118.2500
        },
        medicalEligibility: { isEligible: true, lastScreenedDate: new Date() }
      },
      {
        name: 'Emma Watson',
        email: 'emma.watson@gmail.com',
        password: 'Donor@123',
        phone: '+1 (555) 017-6006',
        role: 'donor',
        bloodGroup: 'A-',
        gender: 'Female',
        age: 27,
        weight: 54,
        availableToDonate: true,
        donationCount: 3,
        totalUnitsDonated: 3,
        rewardPoints: 350,
        badge: 'Silver Hero',
        location: {
          city: 'New York',
          state: 'NY',
          address: '90 Park Ave',
          pincode: '10016',
          lat: 40.7510,
          lng: -73.9780
        },
        medicalEligibility: { isEligible: true, lastScreenedDate: new Date() }
      },
      {
        name: 'David Beckham',
        email: 'david.beckham@gmail.com',
        password: 'Donor@123',
        phone: '+1 (555) 018-7007',
        role: 'donor',
        bloodGroup: 'B-',
        gender: 'Male',
        age: 40,
        weight: 78,
        availableToDonate: true,
        donationCount: 6,
        totalUnitsDonated: 6,
        rewardPoints: 680,
        badge: 'Gold Guardian',
        location: {
          city: 'Los Angeles',
          state: 'CA',
          address: '120 Sunset Blvd',
          pincode: '90028',
          lat: 34.0980,
          lng: -118.3270
        },
        medicalEligibility: { isEligible: true, lastScreenedDate: new Date() }
      },
      {
        name: 'Maya Lin',
        email: 'maya.lin@gmail.com',
        password: 'Donor@123',
        phone: '+1 (555) 019-8008',
        role: 'donor',
        bloodGroup: 'AB-',
        gender: 'Female',
        age: 25,
        weight: 52,
        availableToDonate: true,
        donationCount: 2,
        totalUnitsDonated: 2,
        rewardPoints: 200,
        badge: 'Bronze Life Saver',
        location: {
          city: 'New York',
          state: 'NY',
          address: '15 Washington Square',
          pincode: '10012',
          lat: 40.7308,
          lng: -73.9973
        },
        medicalEligibility: { isEligible: true, lastScreenedDate: new Date() }
      }
    ]);

    console.log('[Seeder] Populating Blood Bank Inventories...');
    const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    const componentTypes = [
      'Whole Blood',
      'Packed Red Blood Cells (PRBC)',
      'Platelets (Single Donor / RDP)',
      'Fresh Frozen Plasma (FFP)'
    ];

    const inventoryItems = [];
    bloodBanks.forEach((bank) => {
      bloodGroups.forEach((group) => {
        componentTypes.forEach((comp) => {
          let units = Math.floor(Math.random() * 20) + 2;
          if (group === 'O-' || group === 'AB-') {
            units = Math.floor(Math.random() * 6) + 1; // Scarce blood groups
          }

          inventoryItems.push({
            bloodBank: bank._id,
            bloodGroup: group,
            componentType: comp,
            unitsAvailable: units,
            unitsReserved: Math.floor(Math.random() * 3),
            lowStockThreshold: 5,
            batches: [
              {
                batchNumber: `BATCH-${bank.name.slice(0, 3).toUpperCase()}-${group}-${Date.now().toString().slice(-4)}`,
                collectedDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
                expiryDate: new Date(Date.now() + (comp.includes('Platelet') ? 3 : 30) * 24 * 60 * 60 * 1000),
                unitsCount: units,
                status: 'Available'
              }
            ]
          });
        });
      });
    });
    await Inventory.insertMany(inventoryItems);

    console.log('[Seeder] Creating Active & Emergency Blood Requests...');
    const requester = users.find((u) => u.email === 'mark.requester@gmail.com');
    const donorSarah = users.find((u) => u.email === 'sarah.connor@gmail.com');
    const donorJohn = users.find((u) => u.email === 'john.doe@gmail.com');
    const donorRahul = users.find((u) => u.email === 'rahul.sharma@gmail.com');

    await BloodRequest.create([
      {
        patientName: 'Emma Richardson',
        patientAge: 42,
        patientGender: 'Female',
        bloodGroup: 'O-',
        componentType: 'Whole Blood',
        unitsRequired: 3,
        unitsFulfilled: 1,
        urgencyLevel: 'Critical - Immediate SOS',
        hospitalName: 'Metro General Trauma Center',
        hospitalAddress: '500 1st Avenue, Emergency Ward 4B',
        city: 'New York',
        state: 'NY',
        pincode: '10001',
        contactPerson: 'Dr. Robert Vance',
        contactPhone: '+1 (555) 019-9111',
        alternatePhone: '+1 (555) 019-9112',
        doctorName: 'Dr. Robert Vance, Trauma Surgeon',
        caseDetails: 'Emergency post-operative hemorrhaging after vehicle accident. Requires immediate O-negative blood.',
        status: 'In Progress',
        requester: requester._id,
        matchedDonors: [
          { donor: donorSarah._id, status: 'Accepted', notifiedAt: new Date(), responseDate: new Date() }
        ],
        fulfilledDonors: [
          { donor: donorSarah._id, unitsDonated: 1, fulfilledAt: new Date(), certificateId: 'BDEMS-2025-881293' }
        ],
        sosBroadcastSent: true
      },
      {
        patientName: 'Lucas Miller',
        patientAge: 9,
        patientGender: 'Male',
        bloodGroup: 'A+',
        componentType: 'Platelets (Single Donor / RDP)',
        unitsRequired: 2,
        unitsFulfilled: 0,
        urgencyLevel: 'Urgent',
        hospitalName: 'Childrens Memorial Hospital',
        hospitalAddress: '240 East 38th Street',
        city: 'New York',
        state: 'NY',
        pincode: '10016',
        contactPerson: 'David Miller (Father)',
        contactPhone: '+1 (555) 018-8833',
        doctorName: 'Dr. Jennifer Adams, Pediatric Oncology',
        caseDetails: 'Leukemia patient undergoing chemotherapy. Low platelet count (18,000/mcL).',
        status: 'Pending',
        requester: requester._id,
        matchedDonors: [
          { donor: donorRahul._id, status: 'Notified', notifiedAt: new Date() }
        ],
        sosBroadcastSent: true
      },
      {
        patientName: 'Robert Martinez',
        patientAge: 58,
        patientGender: 'Male',
        bloodGroup: 'B+',
        componentType: 'Packed Red Blood Cells (PRBC)',
        unitsRequired: 2,
        unitsFulfilled: 2,
        urgencyLevel: 'Normal',
        hospitalName: 'Presbyterian Heart Institute',
        hospitalAddress: '68th & York Avenue',
        city: 'New York',
        state: 'NY',
        pincode: '10021',
        contactPerson: 'Maria Martinez',
        contactPhone: '+1 (555) 017-7711',
        doctorName: 'Dr. Gregory House',
        caseDetails: 'Elective coronary bypass surgery scheduled.',
        status: 'Fulfilled',
        requester: requester._id,
        fulfilledDonors: [
          { donor: donorJohn._id, unitsDonated: 2, fulfilledAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), certificateId: 'BDEMS-2025-449102' }
        ]
      }
    ]);

    console.log('[Seeder] Creating Blood Donation Camps...');
    await Camp.create([
      {
        title: 'City-Wide Mega Life Saver Blood Drive',
        organizedBy: 'Red Cross Society & City Health Dept',
        bloodBankRef: bloodBanks[1]._id,
        venue: 'Grand Central Terminal - Main Concourse East',
        city: 'New York',
        state: 'NY',
        lat: 40.7527,
        lng: -73.9772,
        startDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        endDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
        startTime: '09:00 AM',
        endTime: '06:00 PM',
        contactPhone: '+1 (555) 014-7722',
        targetUnits: 250,
        unitsCollected: 0,
        status: 'Upcoming',
        description: 'Join hundreds of local heroes donating blood. Free medical checkup, donor t-shirt, and certificate provided.',
        registeredDonors: [
          { donor: donorJohn._id, timeSlot: '10:00 AM - 11:00 AM', registeredAt: new Date() },
          { donor: donorRahul._id, timeSlot: '02:00 PM - 03:00 PM', registeredAt: new Date() }
        ]
      },
      {
        title: 'University Campus Youth Blood Camp',
        organizedBy: 'Youth Red Cross Club & Metro Apex Hospital',
        bloodBankRef: bloodBanks[0]._id,
        venue: 'NYU Student Center Auditorium, Washington Square',
        city: 'New York',
        state: 'NY',
        lat: 40.7295,
        lng: -73.9965,
        startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        startTime: '10:00 AM',
        endTime: '05:00 PM',
        contactPhone: '+1 (555) 019-2831',
        targetUnits: 150,
        status: 'Upcoming',
        description: 'Annual college blood donation fest with awareness workshop and live music.',
        registeredDonors: []
      }
    ]);

    console.log('[Seeder] Creating Donation History Records & Certificates...');
    await DonationRecord.create([
      {
        donor: donorSarah._id,
        bloodBank: bloodBanks[0]._id,
        facilityName: 'Metro Apex Blood Center',
        bloodGroup: 'O-',
        componentDonated: 'Whole Blood',
        units: 1,
        donationDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        certificateNumber: 'BDEMS-2025-881293',
        livesImpacted: 3,
        status: 'Verified',
        remarks: 'Emergency voluntary donation for trauma patient.'
      },
      {
        donor: donorJohn._id,
        bloodBank: bloodBanks[1]._id,
        facilityName: 'Red Cross Regional Blood Bank',
        bloodGroup: 'O+',
        componentDonated: 'Packed Red Blood Cells (PRBC)',
        units: 2,
        donationDate: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
        certificateNumber: 'BDEMS-2025-449102',
        livesImpacted: 6,
        status: 'Verified',
        remarks: 'Scheduled voluntary donation.'
      }
    ]);

    console.log('[Seeder] Creating Notifications...');
    await Notification.create([
      {
        recipient: donorSarah._id,
        title: '🚨 EMERGENCY SOS: O- Blood Needed Urgently!',
        message: 'Patient Emma Richardson urgently needs 3 units of O- at Metro General Trauma Center, New York. Your blood group is compatible. Please help save a life!',
        type: 'EMERGENCY_SOS',
        urgency: 'critical',
        metadata: {
          patientName: 'Emma Richardson',
          bloodGroup: 'O-',
          hospitalName: 'Metro General Trauma Center',
          contactPhone: '+1 (555) 019-9111',
          city: 'New York'
        }
      },
      {
        recipient: donorSarah._id,
        title: '🎖️ Donation Confirmed & Life-Saver Certificate Issued!',
        message: 'Thank you Sarah! Your donation of 1 unit for Emma Richardson was recorded. Certificate #BDEMS-2025-881293',
        type: 'BADGE_EARNED',
        urgency: 'medium'
      }
    ]);

    console.log('[Seeder] Database successfully seeded with full realistic test data!');
  } catch (error) {
    console.error('[Seeder Error]:', error);
  }
};

// Run standalone if invoked directly
if (require.main === module) {
  seedDatabase().then(async () => {
    await disconnectDB();
    process.exit(0);
  });
}

module.exports = seedDatabase;
