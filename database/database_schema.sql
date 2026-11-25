CREATE DATABASE IF NOT EXISTS evntdb;
USE evntdb;
CREATE TABLE IF NOT EXISTS users (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(50)  NOT NULL,
    email         VARCHAR(50)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS event_registrations (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    user_id        INT          NOT NULL,
    full_name      VARCHAR(50)  NOT NULL,
    event_name     VARCHAR(50)  NOT NULL,
    seats          TINYINT UNSIGNED NOT NULL,
    dietary        VARCHAR(20)  NOT NULL,
    cnic_encrypted TEXT         NOT NULL,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_registration_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE,
    CONSTRAINT chk_seats
        CHECK (seats BETWEEN 1 AND 4),
    CONSTRAINT uq_user_event
        UNIQUE (user_id, event_name)
);
