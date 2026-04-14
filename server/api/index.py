import os
import sys

# Ensure `main.py` (one level up) is importable on Vercel runtime.
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

from main import app
