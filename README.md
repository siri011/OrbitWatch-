# OrbitWatch: Continuous Collision Risk Screening for Satellites and Orbital Debris

OrbitWatch is a web-based, mission-control dashboard that performs continuous collision risk screening for operational satellites and trackable orbital debris using the **SGP4 propagation model**.

## Features

- **Mission Control Dashboard**: High-fidelity space theme with interactive, real-time status reporting.
- **SGP4 Propagation**: Propagates orbital states (position and velocity) over the selected prediction window (1, 6, 12, or 24 hours).
- **Proximity Detection**: Calculates 3D minimum distance (miss distance) and exact Time of Closest Approach (TCA) using a fast coarse-to-fine search algorithm.
- **Dynamic Collision Animation**: Visualizes high/medium risk conjunction events on an HTML5 canvas with collision and particle explosion animations.
- **Automated Scheduling**: Automatically runs background scans at a user-selected interval (1, 2, 4, 6, 12, or 24 hours).
- **Interactive Forms**: Register new satellites by providing standard TLE data.

## Getting Started

### Prerequisites

- Python 3.8 or higher installed.

### Setup and Installation

1. Navigate to the project directory:
   ```bash
   cd "C:\Users\UPPARAM SHRAVANI\.gemini\antigravity\scratch\orbitwatch"
   ```

2. Create a virtual environment:
   ```bash
   python -m venv venv
   ```

3. Activate the virtual environment:
   - **Windows (PowerShell)**:
     ```powershell
     .\venv\Scripts\Activate.ps1
     ```
   - **Windows (Command Prompt)**:
     ```cmd
     .\venv\Scripts\activate.bat
     ```
   - **macOS / Linux**:
     ```bash
     source venv/bin/activate
     ```

4. Install the required dependencies:
   ```bash
   pip install -r requirements.txt
   ```

5. Run the web server:
   ```bash
   python app.py
   ```

6. Open your web browser and navigate to:
   ```url
   http://127.0.0.1:5000
   ```
