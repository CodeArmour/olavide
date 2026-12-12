-- Run once on existing installations, with the app stopped, before db push.
-- MySQL requires the AUTO_INCREMENT column and its key in the same ALTER.
ALTER TABLE `room_priority_claims`
  ADD COLUMN `queueOrder` INTEGER NOT NULL AUTO_INCREMENT,
  ADD UNIQUE INDEX `room_priority_claims_queueOrder_key` (`queueOrder`);

-- Preserve the old queue order for existing claims. Negative intermediate
-- values avoid unique-index collisions while the sequence is reassigned.
CREATE TEMPORARY TABLE `priority_claim_order` AS
  SELECT `id`, ROW_NUMBER() OVER (ORDER BY `createdAt`, `id`) AS `originalOrder`
  FROM `room_priority_claims`;
UPDATE `room_priority_claims` c
  JOIN `priority_claim_order` o ON o.id = c.id
  SET c.queueOrder = -o.originalOrder;
UPDATE `room_priority_claims` SET `queueOrder` = -`queueOrder`;
DROP TEMPORARY TABLE `priority_claim_order`;
