import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "orbitwatch.db")

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Satellites table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS satellites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        tle_line1 TEXT NOT NULL,
        tle_line2 TEXT NOT NULL,
        mission TEXT,
        country TEXT,
        launch_date TEXT,
        orbit_type TEXT,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
    """)
    
    # Collision screening runs table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS collision_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        prediction_window INTEGER NOT NULL,
        alert_distance REAL NOT NULL,
        objects_processed INTEGER NOT NULL,
        status TEXT NOT NULL
    )
    """)
    
    # Alerts table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS alerts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id INTEGER,
        satellite_name TEXT NOT NULL,
        debris_name TEXT NOT NULL,
        min_distance REAL NOT NULL,
        tca TEXT NOT NULL,
        risk_level TEXT NOT NULL,
        recommendation TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (run_id) REFERENCES collision_runs (id) ON DELETE CASCADE
    )
    """)
    
    # System status table for tracking TLE updates
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS system_status (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        last_tle_update DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'Updated'
    )
    """)
    
    # Insert initial system status row if not exists
    cursor.execute("SELECT COUNT(*) FROM system_status")
    if cursor.fetchone()[0] == 0:
        cursor.execute("INSERT INTO system_status (last_tle_update, status) VALUES (CURRENT_TIMESTAMP, 'Updated')")
    
    # Dynamically check and add relative_velocity & collision_probability columns to alerts table
    try:
        cursor.execute("ALTER TABLE alerts ADD COLUMN relative_velocity REAL")
    except sqlite3.OperationalError:
        pass
    try:
        cursor.execute("ALTER TABLE alerts ADD COLUMN collision_probability REAL")
    except sqlite3.OperationalError:
        pass

    conn.commit()
    conn.close()

def add_satellite(name, tle_line1, tle_line2, mission=None, country=None, launch_date=None, orbit_type=None, description=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
        INSERT INTO satellites (name, tle_line1, tle_line2, mission, country, launch_date, orbit_type, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (name, tle_line1, tle_line2, mission, country, launch_date, orbit_type, description))
        conn.commit()
        return True
    except sqlite3.IntegrityError:
        # Satellite already exists, let's update it
        cursor.execute("""
        UPDATE satellites
        SET tle_line1 = ?, tle_line2 = ?, mission = ?, country = ?, launch_date = ?, orbit_type = ?, description = ?
        WHERE name = ?
        """, (tle_line1, tle_line2, mission, country, launch_date, orbit_type, description, name))
        conn.commit()
        return True
    finally:
        conn.close()

def get_all_satellites():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM satellites ORDER BY name ASC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_satellite_by_name(name):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM satellites WHERE name = ?", (name,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def log_collision_run(prediction_window, alert_distance, objects_processed, status):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT INTO collision_runs (prediction_window, alert_distance, objects_processed, status)
    VALUES (?, ?, ?, ?)
    """, (prediction_window, alert_distance, objects_processed, status))
    run_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return run_id

def log_alerts(alerts_list):
    if not alerts_list:
        return
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.executemany("""
    INSERT INTO alerts (run_id, satellite_name, debris_name, min_distance, tca, risk_level, recommendation, relative_velocity, collision_probability)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, [(
        a['run_id'], 
        a['satellite_name'], 
        a['debris_name'], 
        a['min_distance'], 
        a['tca'], 
        a['risk_level'], 
        a['recommendation'],
        a.get('relative_velocity', 0.0),
        a.get('collision_probability', 0.0)
    ) for a in alerts_list])
    conn.commit()
    conn.close()

def get_latest_run_and_alerts():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Get last successful run
    cursor.execute("SELECT * FROM collision_runs WHERE status = 'success' ORDER BY run_timestamp DESC LIMIT 1")
    run = cursor.fetchone()
    
    if not run:
        conn.close()
        return None, []
        
    run_dict = dict(run)
    cursor.execute("SELECT * FROM alerts WHERE run_id = ? ORDER BY min_distance ASC", (run_dict['id'],))
    alerts = cursor.fetchall()
    conn.close()
    return run_dict, [dict(a) for a in alerts]

def update_dataset_status(status="Updated"):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE system_status SET last_tle_update = CURRENT_TIMESTAMP, status = ? WHERE id = 1", (status,))
    conn.commit()
    conn.close()

def get_dataset_status():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM system_status WHERE id = 1")
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else {"last_tle_update": "N/A", "status": "Pending"}

# Initialize DB on import
init_db()

def get_all_runs():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM collision_runs ORDER BY run_timestamp DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_alerts_for_run(run_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM alerts WHERE run_id = ? ORDER BY min_distance ASC", (run_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]
