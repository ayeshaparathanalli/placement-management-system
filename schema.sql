-- ============================================
--  PLACEMENT MANAGEMENT SYSTEM - DATABASE SCHEMA
-- ============================================

CREATE DATABASE IF NOT EXISTS placement_db;
USE placement_db;

-- USERS TABLE (Admin + Viewer login)
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,         -- store bcrypt hash
  role ENUM('admin', 'viewer') DEFAULT 'viewer',
  full_name VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- COMPANIES TABLE
CREATE TABLE companies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  logo_url VARCHAR(300),
  industry VARCHAR(100),
  website VARCHAR(200),
  hr_contact VARCHAR(100),
  hr_email VARCHAR(150),
  visit_date DATE,
  package_min DECIMAL(10,2),             -- LPA
  package_max DECIMAL(10,2),             -- LPA
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- STUDENTS TABLE
CREATE TABLE students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(20) UNIQUE NOT NULL, -- College roll number
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150),
  phone VARCHAR(15),
  branch VARCHAR(100),
  batch_year YEAR,
  cgpa DECIMAL(4,2),
  resume_url VARCHAR(300),
  linkedin_url VARCHAR(300),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- PLACEMENTS TABLE (links students to companies)
CREATE TABLE placements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  company_id INT NOT NULL,
  offer_date DATE,
  joining_date DATE,
  package DECIMAL(10,2) NOT NULL,        -- LPA
  role VARCHAR(150),
  offer_type ENUM('internship', 'full-time', 'ppo') DEFAULT 'full-time',
  status ENUM('offered', 'accepted', 'joined', 'declined') DEFAULT 'offered',
  remarks TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);

-- ============================================
--  SEED DATA
-- ============================================

-- Admin and viewer accounts (passwords: admin123 / viewer123)
INSERT INTO users (username, password, role, full_name) VALUES
('admin', '$2b$10$rQZ9uAVn7rdQq.4p7TvAX.KZhkBjU0xAU7z8K1JZY.XoYm3HBKN9O', 'admin', 'Placement Administrator'),
('viewer', '$2b$10$YKNY0LiNXHnrXRaCFi1c7.ybbXqbFQv/cFMqhkOCcSCqwjYC0M3ea', 'viewer', 'Student Viewer');

-- Companies
INSERT INTO companies (name, industry, website, hr_contact, hr_email, visit_date, package_min, package_max, description) VALUES
('Google', 'Technology', 'https://google.com', 'Priya Sharma', 'priya.sharma@google.com', '2024-01-15', 18.00, 35.00, 'Global tech leader in search, cloud, and AI.'),
('Microsoft', 'Technology', 'https://microsoft.com', 'Rohan Mehta', 'rohan.mehta@microsoft.com', '2024-02-10', 16.00, 30.00, 'Enterprise software and cloud services giant.'),
('Amazon', 'E-Commerce / Cloud', 'https://amazon.com', 'Anjali Rao', 'anjali.rao@amazon.com', '2024-02-20', 14.00, 28.00, 'World leading e-commerce and AWS cloud provider.'),
('Infosys', 'IT Services', 'https://infosys.com', 'Kiran Nair', 'kiran.nair@infosys.com', '2024-03-05', 4.00, 8.00, 'Indian multinational IT services corporation.'),
('TCS', 'IT Services', 'https://tcs.com', 'Deepa Pillai', 'deepa.pillai@tcs.com', '2024-03-12', 3.50, 7.00, 'Largest Indian IT company by market cap.'),
('Wipro', 'IT Services', 'https://wipro.com', 'Suresh Kumar', 'suresh.k@wipro.com', '2024-03-18', 4.00, 7.50, 'Global IT, consulting, and business solutions.'),
('Flipkart', 'E-Commerce', 'https://flipkart.com', 'Neha Singh', 'neha.singh@flipkart.com', '2024-04-02', 12.00, 22.00, 'India leading e-commerce marketplace.'),
('Zomato', 'FoodTech', 'https://zomato.com', 'Arjun Patel', 'arjun.patel@zomato.com', '2024-04-15', 8.00, 18.00, 'Leading food delivery and restaurant platform.');

-- Students
INSERT INTO students (student_id, full_name, email, phone, branch, batch_year, cgpa) VALUES
('CS2024001', 'Aarav Sharma', 'aarav.sharma@college.edu', '9876543210', 'Computer Science', 2024, 8.9),
('CS2024002', 'Priya Nair', 'priya.nair@college.edu', '9876543211', 'Computer Science', 2024, 9.1),
('EC2024003', 'Rohan Gupta', 'rohan.gupta@college.edu', '9876543212', 'Electronics', 2024, 8.5),
('CS2024004', 'Sneha Reddy', 'sneha.reddy@college.edu', '9876543213', 'Computer Science', 2024, 9.3),
('ME2024005', 'Karan Singh', 'karan.singh@college.edu', '9876543214', 'Mechanical', 2024, 8.2),
('CS2024006', 'Ananya Patel', 'ananya.patel@college.edu', '9876543215', 'Computer Science', 2024, 8.7),
('IT2024007', 'Dev Kumar', 'dev.kumar@college.edu', '9876543216', 'Information Technology', 2024, 8.6),
('CS2024008', 'Riya Joshi', 'riya.joshi@college.edu', '9876543217', 'Computer Science', 2024, 9.0),
('EC2024009', 'Arjun Menon', 'arjun.menon@college.edu', '9876543218', 'Electronics', 2024, 8.4),
('CS2024010', 'Kavya Iyer', 'kavya.iyer@college.edu', '9876543219', 'Computer Science', 2024, 8.8);

-- Placements
INSERT INTO placements (student_id, company_id, offer_date, joining_date, package, role, offer_type, status) VALUES
(1, 1, '2024-01-20', '2024-07-01', 28.00, 'Software Engineer', 'full-time', 'accepted'),
(2, 2, '2024-02-15', '2024-07-15', 24.00, 'Software Development Engineer', 'full-time', 'joined'),
(3, 4, '2024-03-10', '2024-08-01', 6.50, 'Systems Engineer', 'full-time', 'accepted'),
(4, 3, '2024-02-25', '2024-07-01', 22.00, 'SDE-1', 'full-time', 'joined'),
(5, 6, '2024-03-22', '2024-08-01', 5.50, 'Project Engineer', 'full-time', 'offered'),
(6, 7, '2024-04-10', '2024-07-15', 16.00, 'Software Engineer', 'full-time', 'accepted'),
(7, 5, '2024-03-15', '2024-08-01', 6.00, 'Assistant Systems Engineer', 'full-time', 'accepted'),
(8, 1, '2024-01-22', '2024-07-01', 30.00, 'Senior Software Engineer', 'full-time', 'joined'),
(9, 8, '2024-04-18', '2024-07-15', 12.00, 'Backend Engineer', 'full-time', 'accepted'),
(10, 2, '2024-02-18', '2024-07-15', 20.00, 'Software Engineer', 'full-time', 'accepted');