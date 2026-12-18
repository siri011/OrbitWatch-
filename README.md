# 🛰️ OrbitWatch – Satellite Collision Risk Monitoring System

**OrbitWatch** is a web-based satellite collision risk monitoring system designed to screen potential close approaches between operational satellites and orbital debris using the SGP4 orbital propagation model.

It provides a mission-control-style dashboard to monitor satellite conjunction events, calculate closest approach distances, and identify potential collision risks.

## 🚀 Features

- **Mission Control Dashboard:** Interactive dashboard with satellite and collision-risk information.
- **SGP4 Orbital Propagation:** Predicts satellite positions and velocities over configurable time windows (1, 6, 12, or 24 hours).
- **Proximity Detection:** Calculates minimum 3D separation distance between satellites and orbital debris.
- **Time of Closest Approach (TCA):** Estimates when two orbiting objects come closest to each other.
- **Collision Risk Visualization:** Displays high- and medium-risk conjunction events with animations.
- **Automated Scanning:** Runs background collision scans at configurable intervals.
- **Satellite Registration:** Allows users to register satellites using Two-Line Element (TLE) data.

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Backend | Python, Flask |
| Orbital Propagation | SGP4 |
| Numerical Processing | NumPy |
| Task Scheduling | APScheduler |
| Database | SQLite |
| Frontend | HTML, CSS, JavaScript |

## 📁 Project Structure

```text
OrbitWatch/
│
├── app.py
├── collision_engine.py
├── database.py
├── tle_parser.py
├── requirements.txt
├── README.md
│
├── data/
│   ├── active.tle
│   └── debris.tle
│
├── static/
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── main.js
│
└── templates/
    ├── base.html
    ├── index.html
    ├── new_satellite.html
    └── welcome.html
```

## ⚙️ Installation and Setup

### Prerequisites

- Python 3.8 or higher
- Git

### 1. Clone the repository

```bash
git clone https://github.com/siri011/OrbitWatch-.git
```

### 2. Navigate to the project directory

```bash
cd OrbitWatch-
```

### 3. Create a virtual environment

```bash
python -m venv venv
```

### 4. Activate the virtual environment

**Windows PowerShell:**

```powershell
.\venv\Scripts\Activate.ps1
```

**Windows Command Prompt:**

```cmd
venv\Scripts\activate.bat
```

**macOS / Linux:**

```bash
source venv/bin/activate
```

### 5. Install dependencies

```bash
pip install -r requirements.txt
```

### 6. Run the application

```bash
python app.py
```

### 7. Open the dashboard

Visit the following URL in your browser:

```text
http://127.0.0.1:5000
```

## 🪐 How It Works

1. Satellite and orbital debris TLE data is loaded.
2. The SGP4 model propagates orbital positions.
3. The collision engine evaluates proximity between orbital objects.
4. Minimum separation distance and Time of Closest Approach are calculated.
5. Potential conjunction events are presented on the dashboard.
6. Automated background scans periodically update collision-risk information.

## 🎯 Project Objective

The objective of OrbitWatch is to provide a monitoring interface for identifying potential close approaches between satellites and orbital debris, helping users observe conjunction events and understand orbital collision risks.

## 👩‍💻 Author

**Siri Armoor**

GitHub: [@siri011](https://github.com/siri011)

---

*OrbitWatch – Monitoring orbital proximity for safer space operations.*