-- FlightSeer Database Schema

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Students table
CREATE TABLE IF NOT EXISTS students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(50) NOT NULL,
    training_level VARCHAR(50) NOT NULL CHECK (training_level IN ('Student', 'Private', 'Instrument')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_students_email ON students(email);
CREATE INDEX IF NOT EXISTS idx_students_training_level ON students(training_level);

-- Flight bookings table
CREATE TABLE IF NOT EXISTS flight_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    scheduled_date TIMESTAMP WITH TIME ZONE NOT NULL,
    departure_latitude DECIMAL(10, 8) NOT NULL,
    departure_longitude DECIMAL(11, 8) NOT NULL,
    departure_name VARCHAR(255),
    status VARCHAR(50) NOT NULL CHECK (status IN ('Scheduled', 'Cancelled', 'Rescheduled', 'Completed')) DEFAULT 'Scheduled',
    instructor_name VARCHAR(255),
    aircraft_id VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_bookings_student_id ON flight_bookings(student_id);
CREATE INDEX IF NOT EXISTS idx_bookings_scheduled_date ON flight_bookings(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON flight_bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_upcoming ON flight_bookings(scheduled_date, status) WHERE status = 'Scheduled';

-- TFRs (Temporary Flight Restrictions) table
CREATE TABLE IF NOT EXISTS tfrs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    radius DECIMAL(10, 2) NOT NULL, -- in nautical miles
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    reason VARCHAR(255) NOT NULL,
    notam_number VARCHAR(100),
    altitude_lower INTEGER, -- in feet MSL
    altitude_upper INTEGER, -- in feet MSL
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for TFR queries
CREATE INDEX IF NOT EXISTS idx_tfrs_active ON tfrs(is_active, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_tfrs_time_range ON tfrs(start_time, end_time);

-- Conflict logs table
CREATE TABLE IF NOT EXISTS conflict_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id UUID NOT NULL REFERENCES flight_bookings(id) ON DELETE CASCADE,
    conflict_type VARCHAR(50) NOT NULL CHECK (conflict_type IN ('Weather', 'TFR', 'Both')),
    detected_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    weather_data JSONB,
    tfr_data JSONB,
    notification_sent BOOLEAN DEFAULT false,
    resolved BOOLEAN DEFAULT false,
    resolved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for conflict queries
CREATE INDEX IF NOT EXISTS idx_conflicts_booking_id ON conflict_logs(booking_id);
CREATE INDEX IF NOT EXISTS idx_conflicts_resolved ON conflict_logs(resolved);
CREATE INDEX IF NOT EXISTS idx_conflicts_detected_at ON conflict_logs(detected_at);

-- Reschedule logs table
CREATE TABLE IF NOT EXISTS reschedule_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id UUID NOT NULL REFERENCES flight_bookings(id) ON DELETE CASCADE,
    conflict_log_id UUID NOT NULL REFERENCES conflict_logs(id) ON DELETE CASCADE,
    original_date TIMESTAMP WITH TIME ZONE NOT NULL,
    suggested_options JSONB NOT NULL,
    accepted_option JSONB,
    accepted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for reschedule queries
CREATE INDEX IF NOT EXISTS idx_reschedules_booking_id ON reschedule_logs(booking_id);
CREATE INDEX IF NOT EXISTS idx_reschedules_conflict_id ON reschedule_logs(conflict_log_id);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at triggers to all tables
CREATE TRIGGER update_students_updated_at BEFORE UPDATE ON students
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_flight_bookings_updated_at BEFORE UPDATE ON flight_bookings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tfrs_updated_at BEFORE UPDATE ON tfrs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_conflict_logs_updated_at BEFORE UPDATE ON conflict_logs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reschedule_logs_updated_at BEFORE UPDATE ON reschedule_logs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

