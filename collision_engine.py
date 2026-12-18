import os
import math
from datetime import datetime, timedelta, timezone
from sgp4.api import Satrec, jday
from database import get_db_connection, log_collision_run, log_alerts

def datetime_to_jd_fr(dt):
    # Convert datetime to Julian Date and fraction
    return jday(dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second + dt.microsecond / 1e6)

def calculate_distance(pos1, pos2):
    return math.sqrt((pos1[0] - pos2[0])**2 + (pos1[1] - pos2[1])**2 + (pos1[2] - pos2[2])**2)

def calculate_relative_velocity(vel1, vel2):
    """Calculate the relative velocity magnitude (km/s) between two objects."""
    dvx = vel1[0] - vel2[0]
    dvy = vel1[1] - vel2[1]
    dvz = vel1[2] - vel2[2]
    return math.sqrt(dvx**2 + dvy**2 + dvz**2)

def calculate_collision_probability(min_distance_km, relative_velocity_kms, combined_radius_km=0.05):
    """
    Simplified collision probability estimate using a Gaussian miss-distance model.
    P = exp(-d^2 / (2 * sigma^2)) where sigma scales with velocity uncertainty.
    This is a heuristic model for demonstration — not a full Pc computation.
    """
    if min_distance_km <= 0:
        return 1.0
    # Position uncertainty grows with velocity — heuristic sigma: 0.01 * v km
    sigma = max(0.5, relative_velocity_kms * 0.01)
    # Probability density at closest approach
    prob = math.exp(-(min_distance_km ** 2) / (2 * sigma ** 2))
    # Scale by ratio of collision cross-section to sigma
    pc = prob * (combined_radius_km / sigma) ** 2
    return min(round(pc, 6), 1.0)

def run_screening(target_sats, debris_list, prediction_window_hours, alert_threshold_km):
    """
    Runs conjunction assessment for a list of target satellites against a list of debris.
    Uses a coarse-to-fine search algorithm to remain computationally efficient.
    """
    start_time = datetime.now(timezone.utc)
    end_time = start_time + timedelta(hours=prediction_window_hours)
    
    # Coarse step: 10 minutes (600 seconds)
    coarse_step = 600
    # Fine step: 5 seconds for refining close approaches
    fine_step = 5
    
    # Pre-parse all TLEs into Satrec objects to save time in the loop
    sat_objects = []
    for sat in target_sats:
        try:
            sat_obj = Satrec.twoline2rv(sat['line1'], sat['line2'])
            sat_objects.append({'name': sat['name'], 'obj': sat_obj})
        except Exception as e:
            print(f"Error parsing TLE for {sat['name']}: {e}")
            
    debris_objects = []
    for deb in debris_list:
        try:
            deb_obj = Satrec.twoline2rv(deb['line1'], deb['line2'])
            debris_objects.append({'name': deb['name'], 'obj': deb_obj})
        except Exception as e:
            print(f"Error parsing TLE for {deb['name']}: {e}")
            
    if not sat_objects or not debris_objects:
        return 0, []
        
    alerts = []
    total_pairs = len(sat_objects) * len(debris_objects)
    
    # We will log the run first
    run_id = log_collision_run(prediction_window_hours, alert_threshold_km, total_pairs, "running")
    
    for sat_info in sat_objects:
        sat_name = sat_info['name']
        sat_obj = sat_info['obj']
        
        for deb_info in debris_objects:
            deb_name = deb_info['name']
            deb_obj = deb_info['obj']
            
            # 1. Coarse search phase
            current_time = start_time
            min_coarse_dist = float('inf')
            min_coarse_time = None
            
            while current_time <= end_time:
                jd, fr = datetime_to_jd_fr(current_time)
                
                # Propagate satellite
                err_sat, pos_sat, vel_sat = sat_obj.sgp4(jd, fr)
                # Propagate debris
                err_deb, pos_deb, vel_deb = deb_obj.sgp4(jd, fr)
                
                if err_sat == 0 and err_deb == 0:
                    dist = calculate_distance(pos_sat, pos_deb)
                    if dist < min_coarse_dist:
                        min_coarse_dist = dist
                        min_coarse_time = current_time
                        
                current_time += timedelta(seconds=coarse_step)
                
            # If the closest distance during coarse search is within a critical range,
            # perform a fine search to find the exact TCA and minimum distance.
            # We use 5x the alert threshold as the critical range.
            critical_range = max(200.0, alert_threshold_km * 5)
            
            if min_coarse_dist <= critical_range and min_coarse_time is not None:
                # 2. Fine search phase around the coarse minimum
                fine_start = min_coarse_time - timedelta(seconds=coarse_step)
                fine_end = min_coarse_time + timedelta(seconds=coarse_step)
                
                if fine_start < start_time:
                    fine_start = start_time
                if fine_end > end_time:
                    fine_end = end_time
                    
                current_time = fine_start
                min_fine_dist = float('inf')
                tca = min_coarse_time
                tca_vel_sat = (0, 0, 0)
                tca_vel_deb = (0, 0, 0)
                
                while current_time <= fine_end:
                    jd, fr = datetime_to_jd_fr(current_time)
                    err_sat, pos_sat, vel_s = sat_obj.sgp4(jd, fr)
                    err_deb, pos_deb, vel_d = deb_obj.sgp4(jd, fr)
                    
                    if err_sat == 0 and err_deb == 0:
                        dist = calculate_distance(pos_sat, pos_deb)
                        if dist < min_fine_dist:
                            min_fine_dist = dist
                            tca = current_time
                            tca_vel_sat = vel_s
                            tca_vel_deb = vel_d
                            
                    current_time += timedelta(seconds=fine_step)
                    
                # Check if it violates the threshold or is close enough to be an alert
                # We save all events where the distance is within the critical range for reporting
                if min_fine_dist <= critical_range:
                    # Categorize risk
                    if min_fine_dist < alert_threshold_km * 0.5:
                        risk_level = "HIGH"
                        recommendation = "Immediate monitoring required. Consider avoidance maneuver."
                    elif min_fine_dist < alert_threshold_km:
                        risk_level = "MEDIUM"
                        recommendation = "Increase monitoring frequency and verify next propagation."
                    elif min_fine_dist < alert_threshold_km * 2:
                        risk_level = "LOW"
                        recommendation = "Continue routine monitoring."
                    else:
                        risk_level = "SAFE"
                        recommendation = "No action required."
                    
                    # Calculate relative velocity at TCA
                    rel_vel = calculate_relative_velocity(tca_vel_sat, tca_vel_deb)
                    
                    # Calculate heuristic collision probability
                    coll_prob = calculate_collision_probability(min_fine_dist, rel_vel)
                    
                    alerts.append({
                        "run_id": run_id,
                        "satellite_name": sat_name,
                        "debris_name": deb_name,
                        "min_distance": round(min_fine_dist, 3),
                        "tca": tca.isoformat(),
                        "risk_level": risk_level,
                        "recommendation": recommendation,
                        "relative_velocity": round(rel_vel, 4),
                        "collision_probability": coll_prob
                    })
                    
    # Update run status to success
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE collision_runs SET status = 'success' WHERE id = ?", (run_id,))
    conn.commit()
    conn.close()
    
    # Save all found alerts
    if alerts:
        log_alerts(alerts)
        
    return total_pairs, alerts
