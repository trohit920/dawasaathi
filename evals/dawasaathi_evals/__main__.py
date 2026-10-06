"""Module entry point: `python -m dawasaathi_evals [all|matcher|latency|extraction]`."""

import sys

from dawasaathi_evals.cli import main

sys.exit(main())
