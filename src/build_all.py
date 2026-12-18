"""Build every tool and place the resulting HTML files in the repository root.

Usage:  python3 src/build_all.py
Requires only Python 3 (standard library).
"""
import os
import subprocess
import sys

SRC = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SRC)

# tool folder -> output file
TOOLS = {
    'portal': 'index.html',
    'pid': 'pid-loop-simulator.html',
    'resp': 'pid-response-explorer.html',
    'aw': 'pid-antiwindup.html',
    'ident': 'pid-tuning-rules.html',
    'lap': 'laplace-3d-surface.html',
    'lin': 'nonlinear-vs-linearized.html',
    'splane': 's-plane-time-response.html',
    'routh': 'routh-stability.html',
    'sse': 'steady-state-error.html',
    'freq': 'frequency-response.html',
    'nyq': 'nyquist-stability.html',
    'pm': 'phase-margin-response.html',
    'bode': 'bode-controller-design.html',
    'amc': 'angle-magnitude-conditions.html',
    'rl': 'root-locus.html',
}

for folder, out in TOOLS.items():
    d = os.path.join(SRC, folder)
    r = subprocess.run([sys.executable, 'build.py'], cwd=d, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(f'Error building {folder}:\n{r.stderr}')
    os.replace(os.path.join(d, out), os.path.join(ROOT, out))
    print(f'{out:34s} ok')
