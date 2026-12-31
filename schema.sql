-- ============================================================================
-- Space Unified Application Schema (MariaDB 10.11+ / MySQL 8.0+)
-- Consolidates: 10th-exam, sankalp-app, english-app, dhan-tracker
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 0. CORE: Unified Users Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `legacy_alt_password_hash` VARCHAR(255) DEFAULT NULL,
  `plain_password` VARCHAR(255) DEFAULT NULL,
  `role` TINYINT NOT NULL DEFAULT 0 COMMENT '0: user/student, 1: admin, 2: super_admin',
  `profile_icon` VARCHAR(500) NOT NULL DEFAULT 'user',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_users_email` (`email`),
  INDEX `idx_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 1. MODULE: 10th Exam Tracker (prefixed: exam_*)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `exam_study_settings` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `student_name` VARCHAR(100) NOT NULL DEFAULT 'Student',
  `target_completion_date` DATE NOT NULL DEFAULT '2027-01-31',
  `exam_start_date` DATE NOT NULL DEFAULT '2027-02-15',
  `daily_goal_override` INT DEFAULT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_exam_settings_user` (`user_id`),
  CONSTRAINT `fk_exam_settings_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `exam_subjects` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `color` VARCHAR(30) NOT NULL DEFAULT 'indigo',
  `status` ENUM('active', 'skipped') NOT NULL DEFAULT 'active',
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_exam_subjects_user` (`user_id`),
  CONSTRAINT `fk_exam_subjects_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `exam_lessons` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `subject_id` BIGINT UNSIGNED NOT NULL,
  `chapter_number` INT NOT NULL DEFAULT 1,
  `title` VARCHAR(200) NOT NULL,
  `status` ENUM('active', 'skipped') NOT NULL DEFAULT 'active',
  `priority` ENUM('high', 'medium', 'low') NOT NULL DEFAULT 'medium',
  `total_questions` INT NOT NULL DEFAULT 0,
  `done_questions` INT NOT NULL DEFAULT 0,
  `notes` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_exam_lessons_subject` (`subject_id`),
  CONSTRAINT `fk_exam_lessons_subject` FOREIGN KEY (`subject_id`) REFERENCES `exam_subjects` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `exam_exercises` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `lesson_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `total_questions` INT NOT NULL DEFAULT 0,
  `done_questions` INT NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_exam_exercises_lesson` (`lesson_id`),
  CONSTRAINT `fk_exam_exercises_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `exam_lessons` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `exam_daily_progress_logs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `log_date` DATE NOT NULL,
  `lesson_id` BIGINT UNSIGNED DEFAULT NULL,
  `exercise_id` BIGINT UNSIGNED DEFAULT NULL,
  `questions_delta` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_exam_log_date` (`log_date`),
  INDEX `idx_exam_logs_user_date` (`user_id`, `log_date`),
  CONSTRAINT `fk_exam_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_exam_logs_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `exam_lessons` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_exam_logs_exercise` FOREIGN KEY (`exercise_id`) REFERENCES `exam_exercises` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. MODULE: Sankalp Discipline & Notes (prefixed: sankalp_*)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sankalp_categories` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_sankalp_categories_user` (`user_id`),
  CONSTRAINT `fk_sankalp_categories_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sankalp_subcategories` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `category_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_sankalp_subcategories_cat` (`category_id`),
  CONSTRAINT `fk_sankalp_subcategories_cat` FOREIGN KEY (`category_id`) REFERENCES `sankalp_categories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sankalps` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `status` ENUM('ACTIVE', 'RETIRED') NOT NULL DEFAULT 'ACTIVE',
  `retired_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_sankalps_user` (`user_id`),
  INDEX `idx_sankalps_status` (`status`),
  INDEX `idx_sankalps_dates` (`start_date`, `end_date`),
  CONSTRAINT `fk_sankalps_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sankalp_tasks` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `sankalp_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `status` ENUM('ACTIVE', 'RETIRED') NOT NULL DEFAULT 'ACTIVE',
  `retired_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_sankalp_tasks_sankalp` (`sankalp_id`),
  INDEX `idx_sankalp_tasks_status` (`status`),
  CONSTRAINT `fk_sankalp_tasks_sankalp` FOREIGN KEY (`sankalp_id`) REFERENCES `sankalps` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sankalp_subtasks` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `task_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_sankalp_subtasks_task` (`task_id`),
  CONSTRAINT `fk_sankalp_subtasks_task` FOREIGN KEY (`task_id`) REFERENCES `sankalp_tasks` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sankalp_task_completions` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `task_id` BIGINT UNSIGNED NOT NULL,
  `completed_date` DATE NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_sankalp_task_date` (`task_id`, `completed_date`),
  INDEX `idx_sankalp_task_comp_date` (`completed_date`),
  CONSTRAINT `fk_sankalp_task_comp_task` FOREIGN KEY (`task_id`) REFERENCES `sankalp_tasks` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sankalp_subtask_completions` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `subtask_id` BIGINT UNSIGNED NOT NULL,
  `completed_date` DATE NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_sankalp_subtask_date` (`subtask_id`, `completed_date`),
  INDEX `idx_sankalp_subtask_comp_date` (`completed_date`),
  CONSTRAINT `fk_sankalp_subtask_comp_subtask` FOREIGN KEY (`subtask_id`) REFERENCES `sankalp_subtasks` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sankalp_notes` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `category_id` BIGINT UNSIGNED DEFAULT NULL,
  `subcategory_id` BIGINT UNSIGNED DEFAULT NULL,
  `title` VARCHAR(255) NOT NULL,
  `content` LONGTEXT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_sankalp_notes_user` (`user_id`),
  INDEX `idx_sankalp_notes_cat` (`category_id`),
  INDEX `idx_sankalp_notes_subcat` (`subcategory_id`),
  INDEX `idx_sankalp_notes_updated` (`updated_at`),
  CONSTRAINT `fk_sankalp_notes_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sankalp_notes_cat` FOREIGN KEY (`category_id`) REFERENCES `sankalp_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sankalp_notes_subcat` FOREIGN KEY (`subcategory_id`) REFERENCES `sankalp_subcategories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. MODULE: English Studio / FluentEdge (prefixed: eng_*)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `eng_categories` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `icon` VARCHAR(50) DEFAULT '📚',
  `description` VARCHAR(255) DEFAULT NULL,
  `order_index` INT DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_eng_cat_name` (`name`),
  UNIQUE KEY `uq_eng_cat_slug` (`slug`),
  INDEX `idx_eng_cat_order` (`order_index`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eng_lessons` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `lesson_date` DATE NOT NULL,
  `topic` VARCHAR(255) DEFAULT NULL,
  `status` TINYINT NOT NULL DEFAULT 0 COMMENT '0: draft, 1: published, 2: archived',
  `author_id` BIGINT UNSIGNED DEFAULT NULL,
  `category_id` BIGINT UNSIGNED DEFAULT NULL,
  `lesson_type` TINYINT NOT NULL DEFAULT 0 COMMENT '0: daily_class, 1: foundational_topic',
  `content` LONGTEXT DEFAULT NULL,
  `requires_revision` TINYINT(1) NOT NULL DEFAULT 1,
  `revision_count` TINYINT NOT NULL DEFAULT 4,
  `revision_intervals` VARCHAR(255) DEFAULT '[0, 1, 2, 7]',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_eng_lessons_type_status` (`lesson_type`, `status`),
  INDEX `idx_eng_lessons_date` (`lesson_date`),
  INDEX `idx_eng_lessons_cat` (`category_id`),
  CONSTRAINT `fk_eng_lessons_author` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_eng_lessons_cat` FOREIGN KEY (`category_id`) REFERENCES `eng_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eng_lesson_completions` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `lesson_id` BIGINT UNSIGNED NOT NULL,
  `completed` TINYINT(1) NOT NULL DEFAULT 0,
  `needs_revision` TINYINT(1) NOT NULL DEFAULT 0,
  `completed_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_eng_user_lesson_comp` (`user_id`, `lesson_id`),
  CONSTRAINT `fk_eng_comp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_eng_comp_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `eng_lessons` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eng_student_lesson_revisions` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `lesson_id` BIGINT UNSIGNED NOT NULL,
  `current_stage` INT NOT NULL DEFAULT 0,
  `max_stages` INT NOT NULL DEFAULT 4,
  `stages_data` LONGTEXT DEFAULT NULL,
  `next_unlock_at` DATETIME DEFAULT NULL,
  `notified_unlock_stage` INT DEFAULT NULL,
  `is_fully_completed` TINYINT(1) NOT NULL DEFAULT 0,
  `completed_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_eng_user_lesson_rev` (`user_id`, `lesson_id`),
  INDEX `idx_eng_rev_user_stage` (`user_id`, `is_fully_completed`),
  INDEX `idx_eng_rev_unlock` (`next_unlock_at`),
  CONSTRAINT `fk_eng_rev_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_eng_rev_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `eng_lessons` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eng_lesson_comments` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `lesson_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `parent_id` BIGINT UNSIGNED DEFAULT NULL,
  `content` TEXT NOT NULL,
  `reactions` LONGTEXT DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_eng_comments_lesson` (`lesson_id`),
  INDEX `idx_eng_comments_parent` (`parent_id`),
  CONSTRAINT `fk_eng_comments_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `eng_lessons` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_eng_comments_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_eng_comments_parent` FOREIGN KEY (`parent_id`) REFERENCES `eng_lesson_comments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eng_chat_sessions` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(255) NOT NULL DEFAULT 'New Chat',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_eng_chat_sessions_user` (`user_id`, `updated_at`),
  CONSTRAINT `fk_eng_chat_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eng_lesson_chat_messages` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `lesson_id` BIGINT UNSIGNED DEFAULT NULL,
  `session_id` BIGINT UNSIGNED DEFAULT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `role` VARCHAR(50) NOT NULL COMMENT 'user, assistant, model',
  `content` TEXT NOT NULL,
  `audio_url` VARCHAR(500) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_eng_chat_lesson_user` (`lesson_id`, `user_id`),
  INDEX `idx_eng_chat_session` (`session_id`),
  CONSTRAINT `fk_eng_chat_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `eng_lessons` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_eng_chat_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eng_notes` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `lesson_id` BIGINT UNSIGNED DEFAULT NULL,
  `content` TEXT NOT NULL,
  `is_global` TINYINT(1) NOT NULL DEFAULT 1,
  `reactions` LONGTEXT DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_eng_notes_user` (`user_id`),
  INDEX `idx_eng_notes_lesson` (`lesson_id`),
  CONSTRAINT `fk_eng_notes_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_eng_notes_lesson` FOREIGN KEY (`lesson_id`) REFERENCES `eng_lessons` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eng_note_shares` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `note_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `can_edit` TINYINT(1) NOT NULL DEFAULT 0,
  `status` TINYINT NOT NULL DEFAULT 0 COMMENT '0: pending, 1: accepted, 2: declined',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_eng_note_user_share` (`note_id`, `user_id`),
  CONSTRAINT `fk_eng_shares_note` FOREIGN KEY (`note_id`) REFERENCES `eng_notes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_eng_shares_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eng_activity_logs` (
  `id` VARCHAR(100) PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `user_name` VARCHAR(255) NOT NULL,
  `user_email` VARCHAR(255) NOT NULL,
  `user_role` TINYINT NOT NULL DEFAULT 0,
  `action` VARCHAR(50) NOT NULL,
  `resource_type` VARCHAR(50) NOT NULL,
  `resource_id` VARCHAR(100) DEFAULT NULL,
  `resource_title` VARCHAR(255) DEFAULT NULL,
  `details` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_eng_activity_user` (`user_id`),
  INDEX `idx_eng_activity_date` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eng_notifications` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `actor_id` BIGINT UNSIGNED DEFAULT NULL,
  `type` VARCHAR(50) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `message` TEXT NOT NULL,
  `link` VARCHAR(255) DEFAULT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_eng_notif_user_read` (`user_id`, `is_read`),
  INDEX `idx_eng_notif_created` (`created_at`),
  CONSTRAINT `fk_eng_notif_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_eng_notif_actor` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. MODULE: Dhan Tracker (prefixed: dhan_*, user-scoped)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `dhan_categories` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_dhan_user_category` (`user_id`, `name`),
  INDEX `idx_dhan_categories_user` (`user_id`),
  CONSTRAINT `fk_dhan_categories_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dhan_common_items` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `default_price` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `quantity` VARCHAR(100) NOT NULL DEFAULT '',
  `category` VARCHAR(100) NOT NULL DEFAULT 'Food',
  `emoji` VARCHAR(32) NOT NULL DEFAULT '🛒',
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_dhan_items_user` (`user_id`),
  CONSTRAINT `fk_dhan_items_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dhan_expenses` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `item` VARCHAR(255) NOT NULL,
  `price` DECIMAL(10, 2) NOT NULL,
  `date` DATE NOT NULL,
  `quantity` VARCHAR(100) NOT NULL DEFAULT '',
  `category` VARCHAR(100) NOT NULL DEFAULT 'Food',
  `notes` TEXT,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_dhan_expenses_user_date` (`user_id`, `date`),
  INDEX `idx_dhan_expenses_category` (`user_id`, `category`),
  CONSTRAINT `fk_dhan_expenses_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dhan_incomes` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `source` VARCHAR(255) NOT NULL,
  `type` ENUM('salary', 'other') NOT NULL DEFAULT 'salary',
  `amount` DECIMAL(12, 2) NOT NULL,
  `date` DATE NOT NULL,
  `notes` TEXT,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_dhan_incomes_user_date` (`user_id`, `date`),
  CONSTRAINT `fk_dhan_incomes_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
