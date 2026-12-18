import os
from database import get_all_satellites

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
ACTIVE_TLE_PATH = os.path.join(DATA_DIR, "active.tle")
DEBRIS_TLE_PATH = os.path.join(DATA_DIR, "debris.tle")

def parse_tle_file(filepath):
    """
    Parses a local TLE file. Supports standard 3-line format (Name, Line 1, Line 2)
    and 2-line format (where name is generated from catalog number).
    """
    satellites = []
    if not os.path.exists(filepath):
        return satellites
        
    with open(filepath, 'r') as f:
        lines = [line.strip() for line in f.readlines() if line.strip()]
        
    i = 0
    while i < len(lines):
        # 3-line TLE format: Line 0 (Name), Line 1 (starts with 1), Line 2 (starts with 2)
        if i + 2 < len(lines) and lines[i+1].startswith('1') and lines[i+2].startswith('2'):
            name = lines[i]
            line1 = lines[i+1]
            line2 = lines[i+2]
            satellites.append({
                "name": name,
                "line1": line1,
                "line2": line2
            })
            i += 3
        # 2-line TLE format (No name line)
        elif i + 1 < len(lines) and lines[i].startswith('1') and lines[i+1].startswith('2'):
            line1 = lines[i]
            line2 = lines[i+1]
            # Catalog number is at character index 2 to 7 (5 characters)
            cat_num = line1[2:7].strip()
            name = f"DEBRIS_{cat_num}"
            satellites.append({
                "name": name,
                "line1": line1,
                "line2": line2
            })
            i += 2
        else:
            i += 1
            
    return satellites

def get_all_active_satellites():
    """
    Returns a combined list of active satellites from data/active.tle
    and custom satellites saved in the SQLite database.
    """
    # 1. Load active.tle satellites
    sats = parse_tle_file(ACTIVE_TLE_PATH)
    
    # 2. Load custom satellites from database
    db_sats = get_all_satellites()
    db_names = {s['name'] for s in sats}
    
    for db_sat in db_sats:
        # If not already present from the active.tle list, add it
        if db_sat['name'] not in db_names:
            sats.append({
                "name": db_sat['name'],
                "line1": db_sat['tle_line1'],
                "line2": db_sat['tle_line2']
            })
            db_names.add(db_sat['name'])
            
    return sats

def get_all_debris():
    """
    Returns a list of debris satellites from data/debris.tle.
    """
    return parse_tle_file(DEBRIS_TLE_PATH)
