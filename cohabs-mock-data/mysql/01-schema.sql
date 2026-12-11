-- cohabs-mock-data: synthetic data for the Cohabs Hackathon. Never real people or real leases.
SET NAMES utf8mb4;

CREATE TABLE `cities` (
  `id` VARCHAR(16) NOT NULL,
  `name` VARCHAR(255),
  `countryCode` VARCHAR(255),
  `currency` VARCHAR(255) COMMENT 'one of: EUR, GBP, USD',
  `timezone` VARCHAR(255),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='The cities Cohabs operates in (real).';

CREATE TABLE `houses` (
  `id` VARCHAR(16) NOT NULL,
  `cityId` VARCHAR(16),
  `name` VARCHAR(255),
  `district` VARCHAR(255),
  `openingDate` DATE,
  `bedrooms` INT,
  `bathrooms` INT,
  `totalSurface` INT COMMENT 'm²',
  `energyClass` VARCHAR(255) COMMENT 'one of: A, B, C, D, E',
  `atmosphere` VARCHAR(255),
  `monthlyCharges` DECIMAL(10,2) COMMENT 'per member, in the city currency',
  PRIMARY KEY (`id`),
  FOREIGN KEY (`cityId`) REFERENCES `cities` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Coliving houses: real names, districts and bedroom counts; other figures invented.';

CREATE TABLE `rooms` (
  `id` VARCHAR(16) NOT NULL,
  `houseId` VARCHAR(16),
  `number` INT,
  `floor` INT,
  `category` VARCHAR(255) COMMENT 'one of: essential, classic, classicPlus, affinity, affinityPlus, studio',
  `surface` INT COMMENT 'm²',
  `rent` DECIMAL(10,2) COMMENT 'monthly, city currency',
  `deposit` DECIMAL(10,2),
  `bathroom` VARCHAR(255) COMMENT 'one of: shared, private-shower, private',
  `hasBalcony` TINYINT(1),
  `availabilityDate` DATE COMMENT 'set when the current lease ends within 90 days',
  `isOffMarket` TINYINT(1),
  PRIMARY KEY (`id`),
  FOREIGN KEY (`houseId`) REFERENCES `houses` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Private rooms in each house, with their current price.';

CREATE TABLE `members` (
  `id` VARCHAR(16) NOT NULL,
  `firstName` VARCHAR(255),
  `lastName` VARCHAR(255),
  `email` VARCHAR(255),
  `birthdate` DATE,
  `nationality` VARCHAR(255) COMMENT 'ISO country code',
  `job` VARCHAR(255),
  `employment` VARCHAR(255) COMMENT 'one of: employed, self-employed, student, unemployed',
  `interests` VARCHAR(255) COMMENT 'comma separated',
  `isHouseAmbassador` TINYINT(1),
  `createdAt` DATETIME,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='People: residents, past residents and applicants. All invented (example.com).';

CREATE TABLE `leases` (
  `id` VARCHAR(16) NOT NULL,
  `memberId` VARCHAR(16),
  `roomId` VARCHAR(16),
  `houseId` VARCHAR(16),
  `status` VARCHAR(255) COMMENT 'one of: signed, active, finished, cancelled',
  `signatureDate` DATE,
  `startDate` DATE,
  `endDate` DATE,
  `moveInDate` DATE,
  `moveoutDate` DATE,
  `rentAmount` DECIMAL(10,2),
  `depositAmount` DECIMAL(10,2),
  `endType` VARCHAR(255) COMMENT 'one of: generic, extend, switchRoom, moveout',
  `moveoutReason` VARCHAR(255),
  PRIMARY KEY (`id`),
  FOREIGN KEY (`memberId`) REFERENCES `members` (`id`),
  FOREIGN KEY (`roomId`) REFERENCES `rooms` (`id`),
  FOREIGN KEY (`houseId`) REFERENCES `houses` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='One member renting one room for a period. A room has a chain of leases over time.';

CREATE TABLE `applications` (
  `id` VARCHAR(16) NOT NULL,
  `memberId` VARCHAR(16),
  `cityId` VARCHAR(16),
  `houseId` VARCHAR(16),
  `leaseId` VARCHAR(16),
  `status` VARCHAR(255) COMMENT 'one of: pending, call, sent, booked, won, lost, rejected, nurture',
  `leadSource` VARCHAR(255),
  `leadProfile` VARCHAR(255) COMMENT 'one of: cold, warm, hot',
  `preferredRoomType` VARCHAR(255) COMMENT 'one of: essential, classic, classicPlus, affinity, affinityPlus, studio',
  `budgetMin` DECIMAL(10,2),
  `budgetMax` DECIMAL(10,2),
  `moveinDate` DATE,
  `durationMonths` INT,
  `churnReason` VARCHAR(255),
  `createdAt` DATETIME,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`memberId`) REFERENCES `members` (`id`),
  FOREIGN KEY (`cityId`) REFERENCES `cities` (`id`),
  FOREIGN KEY (`houseId`) REFERENCES `houses` (`id`),
  FOREIGN KEY (`leaseId`) REFERENCES `leases` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='The sales funnel: everyone who applied, won (with the lease) or not.';

CREATE TABLE `tickets` (
  `id` VARCHAR(16) NOT NULL,
  `houseId` VARCHAR(16),
  `memberId` VARCHAR(16),
  `leaseId` VARCHAR(16),
  `category` VARCHAR(255),
  `subcategory` VARCHAR(255),
  `title` VARCHAR(255),
  `description` TEXT,
  `status` VARCHAR(255) COMMENT 'one of: opened, assigned, in_progress, pending_info, solved, closed',
  `priority` VARCHAR(255) COMMENT 'one of: low, medium, high, critical, emergency',
  `scope` VARCHAR(255) COMMENT 'one of: bedroom, bathroom, kitchen, living, laundry, entrance, staircase, garden, all_house',
  `accountableCategory` VARCHAR(255),
  `source` VARCHAR(255) COMMENT 'one of: ben, alfred, back-office; ben: the app, alfred: the assistant',
  `createdAt` DATETIME,
  `solvedAt` DATETIME,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`houseId`) REFERENCES `houses` (`id`),
  FOREIGN KEY (`memberId`) REFERENCES `members` (`id`),
  FOREIGN KEY (`leaseId`) REFERENCES `leases` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Maintenance and service requests filed by residents.';

CREATE TABLE `clubs` (
  `id` VARCHAR(16) NOT NULL,
  `cityId` VARCHAR(16),
  `name` VARCHAR(255),
  `cohabsCategory` VARCHAR(255) COMMENT 'one of: Move, Create, Connect',
  `description` TEXT,
  `visibility` VARCHAR(255) COMMENT 'one of: public, membersOnly',
  `capacity` INT,
  `createdAt` DATETIME,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`cityId`) REFERENCES `cities` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Member communities in each city.';

CREATE TABLE `club_members` (
  `id` VARCHAR(16) NOT NULL,
  `clubId` VARCHAR(16),
  `memberId` VARCHAR(16),
  `role` VARCHAR(255) COMMENT 'one of: owner, member',
  `status` VARCHAR(255) COMMENT 'one of: confirmed, requested, cancelled',
  `createdAt` DATETIME,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`clubId`) REFERENCES `clubs` (`id`),
  FOREIGN KEY (`memberId`) REFERENCES `members` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Who belongs to which club.';

CREATE TABLE `events` (
  `id` VARCHAR(16) NOT NULL,
  `cityId` VARCHAR(16),
  `clubId` VARCHAR(16),
  `houseId` VARCHAR(16),
  `ownerType` VARCHAR(255) COMMENT 'one of: club, cohabs',
  `ownerId` VARCHAR(16),
  `title` VARCHAR(255),
  `cohabsCategory` VARCHAR(255) COMMENT 'one of: Move, Create, Connect',
  `visibility` VARCHAR(255) COMMENT 'one of: public, membersOnly',
  `capacity` INT,
  `startsAt` DATETIME,
  `endsAt` DATETIME,
  `cancelledAt` DATETIME,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`cityId`) REFERENCES `cities` (`id`),
  FOREIGN KEY (`clubId`) REFERENCES `clubs` (`id`),
  FOREIGN KEY (`houseId`) REFERENCES `houses` (`id`),
  FOREIGN KEY (`ownerId`) REFERENCES `members` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Club events and Cohabs house dinners, past and upcoming.';

CREATE TABLE `event_attendees` (
  `id` VARCHAR(16) NOT NULL,
  `eventId` VARCHAR(16),
  `memberId` VARCHAR(16),
  `role` VARCHAR(255) COMMENT 'one of: creator, attendee',
  `status` VARCHAR(255) COMMENT 'one of: confirmed, waitlisted, cancelled',
  `createdAt` DATETIME,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`eventId`) REFERENCES `events` (`id`),
  FOREIGN KEY (`memberId`) REFERENCES `members` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Who signed up to which event.';
