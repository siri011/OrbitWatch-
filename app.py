import os
from datetime import datetime, timezone, timedelta
from flask import Flask, render_template, request, jsonify
from apscheduler.schedulers.background import BackgroundScheduler
import database
import tle_parser
import collision_engine

app = Flask(__name__)
import os

app.config['SECRET_KEY'] = os.environ.get(
    'SECRET_KEY',
    'dev-only-change-this-key'
)

# Global configuration states
CONFIG = {
    "prediction_window": 24, # hours
    "alert_distance": 50.0, # km
    "update_interval": 1, # hours
}

# Initialize Scheduler
scheduler = BackgroundScheduler(daemon=True)

def run_scheduled_analysis():
    """Periodic job run by the scheduler."""
    print("Running scheduled collision risk screening...")
    try:
        active_sats = tle_parser.get_all_active_satellites()
        debris_list = tle_parser.get_all_debris()
        
        # Log to console
        print(f"Loaded {len(active_sats)} active satellites and {len(debris_list)} debris objects.")
        
        total_pairs, alerts = collision_engine.run_screening(
            active_sats, 
            debris_list, 
            CONFIG["prediction_window"], 
            CONFIG["alert_distance"]
        )
        print(f"Scheduled screening complete. Processed {total_pairs} pairs, generated {len(alerts)} alerts.")
    except Exception as e:
        print(f"Error during scheduled screening: {e}")

# Start the scheduler when the app starts
# Use WERKZEUG_RUN_MAIN check to avoid starting duplicate schedulers in debug mode
if not app.debug or os.environ.get('WERKZEUG_RUN_MAIN') == 'true':
    scheduler.add_job(
        run_scheduled_analysis, 
        'interval', 
        hours=CONFIG["update_interval"], 
        id='collision_screening_job'
    )
    scheduler.start()

def reschedule_job(hours):
    """Reschedules the background job dynamically."""
    CONFIG["update_interval"] = hours
    scheduler.modify_job(
        'collision_screening_job', 
        trigger='interval', 
        hours=hours
    )
    print(f"Rescheduled job to run every {hours} hours.")

# ----------------- ROUTES -----------------

@app.route('/')
def welcome():
    """Welcome / Landing page."""
    return render_template('welcome.html')

@app.route('/dashboard')
def index():
    satellites = tle_parser.get_all_active_satellites()
    status = database.get_dataset_status()
    last_run, alerts = database.get_latest_run_and_alerts()
    
    # Calculate next run time
    next_run = None
    job = scheduler.get_job('collision_screening_job')
    if job and job.next_run_time:
        next_run = job.next_run_time.astimezone(timezone.utc).isoformat()
        
    return render_template(
        'index.html',
        satellites=satellites,
        status=status,
        last_run=last_run,
        alerts=alerts,
        next_run=next_run,
        config=CONFIG
    )

@app.route('/new_satellite')
def new_satellite():
    return render_template('new_satellite.html')

@app.route('/api/add_satellite', methods=['POST'])
def api_add_satellite():
    data = request.get_json() or {}
    name = data.get('name')
    tle_line1 = data.get('tle_line1')
    tle_line2 = data.get('tle_line2')
    mission = data.get('mission', '')
    country = data.get('country', '')
    launch_date = data.get('launch_date', '')
    orbit_type = data.get('orbit_type', '')
    description = data.get('description', '')
    
    if not name or not tle_line1 or not tle_line2:
        return jsonify({"success": False, "error": "Name, TLE Line 1 and TLE Line 2 are required."}), 400
        
    success = database.add_satellite(
        name=name,
        tle_line1=tle_line1,
        tle_line2=tle_line2,
        mission=mission,
        country=country,
        launch_date=launch_date,
        orbit_type=orbit_type,
        description=description
    )
    
    if success:
        return jsonify({"success": True})
    else:
        return jsonify({"success": False, "error": "Database insert failed."}), 500

@app.route('/api/run_analysis', methods=['POST'])
def api_run_analysis():
    data = request.get_json() or {}
    target_name = data.get('satellite_name', 'all')
    prediction_window = int(data.get('prediction_window', CONFIG["prediction_window"]))
    alert_distance = float(data.get('alert_distance', CONFIG["alert_distance"]))
    
    # Update current in-memory config for future runs
    CONFIG["prediction_window"] = prediction_window
    CONFIG["alert_distance"] = alert_distance
    
    # Fetch active sats & debris
    if target_name == 'all':
        active_sats = tle_parser.get_all_active_satellites()
    else:
        sat = database.get_satellite_by_name(target_name)
        if not sat:
            # Check file TLE
            all_sats = tle_parser.get_all_active_satellites()
            match = [s for s in all_sats if s['name'] == target_name]
            if match:
                active_sats = match
            else:
                return jsonify({"success": False, "error": f"Satellite {target_name} not found"}), 404
        else:
            active_sats = [{
                "name": sat['name'],
                "line1": sat['tle_line1'],
                "line2": sat['tle_line2']
            }]
            
    debris_list = tle_parser.get_all_debris()
    
    total_pairs, alerts = collision_engine.run_screening(
        active_sats, 
        debris_list, 
        prediction_window, 
        alert_distance
    )
    
    # Return results
    run_info, latest_alerts = database.get_latest_run_and_alerts()
    return jsonify({
        "success": True,
        "run": run_info,
        "alerts": latest_alerts,
        "total_pairs": total_pairs,
        "active_satellites_count": len(active_sats),
        "debris_count": len(debris_list)
    })

@app.route('/api/refresh_dataset', methods=['POST'])
def api_refresh_dataset():
    # Simulate TLE dataset refresh from online sources, or just update the timestamp
    database.update_dataset_status("Updated")
    status = database.get_dataset_status()
    return jsonify({"success": True, "status": status})

@app.route('/api/update_config', methods=['POST'])
def api_update_config():
    data = request.get_json() or {}
    update_interval = int(data.get('update_interval', CONFIG["update_interval"]))
    reschedule_job(update_interval)
    return jsonify({"success": True})

@app.route('/api/status', methods=['GET'])
def api_status():
    status = database.get_dataset_status()
    last_run, alerts = database.get_latest_run_and_alerts()
    
    next_run = None
    job = scheduler.get_job('collision_screening_job')
    if job and job.next_run_time:
        next_run = job.next_run_time.astimezone(timezone.utc).isoformat()
        
    active_sats = len(tle_parser.get_all_active_satellites())
    debris_count = len(tle_parser.get_all_debris())
    
    return jsonify({
        "last_tle_update": status["last_tle_update"],
        "dataset_status": status["status"],
        "active_satellites_count": active_sats,
        "debris_count": debris_count,
        "next_scheduled_run": next_run,
        "last_run": last_run
    })

@app.route('/api/satellite_details', methods=['GET'])
def api_satellite_details():
    """Return TLE-parsed orbital parameters for a satellite by name."""
    name = request.args.get('name', '')
    if not name:
        return jsonify({"success": False, "error": "Name required"}), 400
    
    all_sats = tle_parser.get_all_active_satellites()
    match = next((s for s in all_sats if s['name'] == name), None)
    
    if not match:
        return jsonify({"success": False, "error": "Satellite not found"}), 404
    
    try:
        from sgp4.api import Satrec
        sat = Satrec.twoline2rv(match['line1'], match['line2'])
        details = {
            "name": name,
            "norad_id": str(sat.satnum),
            "epoch": f"{sat.epochyr:02d}{sat.epochdays:.8f}",
            "inclination_deg": round(sat.inclo * (180 / 3.141592653589793), 4),
            "eccentricity": round(sat.ecco, 7),
            "raan_deg": round(sat.nodeo * (180 / 3.141592653589793), 4),
            "arg_perigee_deg": round(sat.argpo * (180 / 3.141592653589793), 4),
            "mean_motion_rev_day": round(sat.no_kozai * (1440 / (2 * 3.141592653589793)), 4),
            "bstar_drag": sat.bstar,
            "mean_anomaly_deg": round(sat.mo * (180 / 3.141592653589793), 4),
            "tle_line1": match['line1'],
            "tle_line2": match['line2']
        }
        # Calculate approximate altitude for circular orbit
        MU = 398600.4418  # km^3/s^2
        n_rad_s = sat.no_kozai / 60.0  # rad/s
        a_km = (MU / (n_rad_s ** 2)) ** (1/3)
        RE = 6378.137
        alt_km = a_km - RE
        details["approx_altitude_km"] = round(alt_km, 1)
        return jsonify({"success": True, "details": details})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/history', methods=['GET'])
def api_history():
    """Return past analysis runs and their alerts."""
    runs = database.get_all_runs()
    history = []
    for run in runs[:10]:  # Last 10 runs
        alerts = database.get_alerts_for_run(run['id'])
        history.append({
            "run": run,
            "alerts": alerts,
            "alert_count": len(alerts)
        })
    return jsonify({"success": True, "history": history})

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
